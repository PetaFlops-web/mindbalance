import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import { clearCheckinDraft } from './draftStorage';
import { CheckinPage } from './pages/CheckinPage';

const MOCK_META = {
  policyVersion: '1.0.0',
  defaultTimezone: 'Asia/Jakarta',
  limits: { maxCheckinsPerDay: 5, maxTriggersPerCheckin: 3 },
  scales: {
    mood: { min: 1, max: 5 },
    energy: { min: 1, max: 5 },
    stress: { min: 1, max: 10 },
  },
  triggers: [
    { code: 'tugas_tenggat', label: 'Tugas dan tenggat' },
    { code: 'ujian_nilai', label: 'Ujian dan nilai' },
  ],
};

describe('CheckinPage (v2)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    clearCheckinDraft();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    clearCheckinDraft();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('tombol lanjut nonaktif sebelum 3 kontrol disentuh, dan mengirim POST /checkins setelah disentuh', async () => {
    const user = userEvent.setup();

    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/meta')) {
        return new Response(JSON.stringify({ status: 'success', data: MOCK_META }), { status: 200 });
      }
      if (url.endsWith('/checkins/latest')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: { checkin: null, todayCount: 0, maxPerDay: 5 },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/checkins') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              id: 'c-1',
              clientId: '11111111-1111-4111-8111-111111111111',
              mood: 4,
              energy: 3,
              stress: 6,
              localDate: '2026-12-09',
              seq: 1,
              createdAt: '2026-12-09T00:00:00Z',
              context: { energyLow: false, stressHigh: false },
              triggers: [],
              todayCount: 1,
              maxPerDay: 5,
            },
            safety: { triggered: false },
          }),
          { status: 201 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<CheckinPage />, { initialEntries: ['/checkin'] });

    const submitBtn = screen.getByRole('button', { name: /^lanjut$/i });
    expect(submitBtn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /baik \(4\/5\)/i }));
    const energyGroup = screen.getByRole('group', { name: /^energi$/i });
    await user.click(energyGroup.querySelector('button:nth-child(3)')!);
    const stressGroup = screen.getByRole('group', { name: /^stres$/i });
    await user.click(stressGroup.querySelector('button:nth-child(6)')!);

    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(
        ([u, init]) => String(u).endsWith('/checkins') && (init as RequestInit)?.method === 'POST',
      );
      expect(postCall).toBeDefined();
    });
  });

  it('menampilkan pesan ramah ketika todayCount sudah mencapai batas 5/hari', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/meta')) {
        return new Response(JSON.stringify({ status: 'success', data: MOCK_META }), { status: 200 });
      }
      if (url.endsWith('/checkins/latest')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: { checkin: null, todayCount: 5, maxPerDay: 5 },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<CheckinPage />, { initialEntries: ['/checkin'] });
    expect(
      await screen.findByText(/kamu sudah mencatat 5 check-in hari ini/i),
    ).toBeInTheDocument();
  });
});
