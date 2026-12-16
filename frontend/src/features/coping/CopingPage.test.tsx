import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { todayLocalDate } from '../../common/lib/date';
import { safetyStore } from '../../common/lib/safetyStore';
import { renderWithProviders } from '../../test/renderWithProviders';
import { CopingPage } from './pages/CopingPage';

const MOCK_SUGGESTIONS = [
  {
    key: 'napas-46',
    title: 'Napas pelan 4–6',
    steps: ['Tarik napas 4 hitungan', 'Hembuskan perlahan 6 hitungan'],
    durationSec: 120,
    type: 'breathing',
    matchedTriggers: ['tugas_tenggat'],
    score: 10,
  },
  {
    key: 'grounding-54321',
    title: 'Fokus indra 5–4–3–2–1',
    steps: ['Sebut 5 benda di sekitarmu', 'Sentuh 4 permukaan berbeda'],
    durationSec: 180,
    type: 'grounding',
    matchedTriggers: ['tugas_tenggat'],
    score: 8,
  },
];

function buildSuggestionsResponse(overrides?: {
  hasCheckin?: boolean;
  checkinId?: string | null;
  completedTodayKeys?: string[];
  suggestions?: typeof MOCK_SUGGESTIONS;
}) {
  return {
    status: 'success',
    data: {
      suggestions: overrides?.suggestions ?? MOCK_SUGGESTIONS,
      context: {
        hasCheckin: overrides?.hasCheckin ?? true,
        checkinId: overrides?.checkinId === undefined ? '11111111-1111-4111-8111-111111111111' : overrides.checkinId,
        localDate: '2026-12-16',
        mood: 2,
        energy: 2,
        stress: 8,
        stressHigh: true,
        energyLow: true,
        triggers: ['tugas_tenggat'],
      },
      completedTodayKeys: overrides?.completedTodayKeys ?? [],
    },
  };
}

describe('CopingPage (F6 persistensi & rating mood sesudah coping)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    localStorage.clear();
    safetyStore.dismiss();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
    localStorage.clear();
    safetyStore.dismiss();
  });

  it('data normal: centang langkah, simpan rating mood 4 + catatan, lalu lanjut ke kartu berikutnya', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/me')) {
        return new Response('{}', { status: 401 });
      }
      if (url.includes('/coping/suggestions')) {
        return new Response(JSON.stringify(buildSuggestionsResponse()), { status: 200 });
      }
      if (url.endsWith('/coping/ratings') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              id: 'r-1',
              suggestionKey: 'napas-46',
              checkinId: '11111111-1111-4111-8111-111111111111',
              moodBefore: 2,
              moodAfter: 4,
              delta: 2,
              improved: true,
              suggestAnother: false,
              unhelpfulStreak: 0,
              considerProfessionalHelp: false,
              localDate: '2026-12-16',
              createdAt: '2026-12-16T03:00:00Z',
            },
            safety: { triggered: false },
          }),
          { status: 201 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<CopingPage />, { initialEntries: ['/coping'] });

    // Kartu 1 terbuka, langkah kartu 2 belum terbuka
    const stepBtn = await screen.findByRole('button', { name: /tarik napas 4 hitungan/i });
    expect(screen.queryByText('Sebut 5 benda di sekitarmu')).not.toBeInTheDocument();

    // Centang sub-langkah -> tersimpan ke localStorage
    await user.click(stepBtn);
    expect(stepBtn).toHaveAttribute('aria-pressed', 'true');
    const savedRaw = localStorage.getItem(`mb:coping-steps:${todayLocalDate()}`);
    expect(savedRaw).toContain('napas-46');

    // Buka form rating mood
    await user.click(screen.getByRole('button', { name: /selesai, beri penilaian/i }));
    const submitBtn = screen.getByRole('button', { name: /simpan penilaian/i });
    expect(submitBtn).toBeDisabled();

    // Pilih mood 4 (Baik) & isi catatan opsional
    await user.click(screen.getByRole('button', { name: /4.*baik/i }));
    const noteInput = screen.getByLabelText(/catatan singkat/i);
    await user.click(noteInput);
    await user.paste('Napas jauh lebih tenang.');
    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);

    // Verifikasi payload POST /coping/ratings
    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(
        ([callUrl, callInit]) =>
          typeof callUrl === 'string' &&
          callUrl.endsWith('/coping/ratings') &&
          (callInit as RequestInit | undefined)?.method === 'POST',
      );
      expect(postCall).toBeDefined();
      const body = JSON.parse(String((postCall?.[1] as RequestInit).body));
      expect(body).toEqual({
        suggestionKey: 'napas-46',
        moodAfter: 4,
        note: 'Napas jauh lebih tenang.',
        checkinId: '11111111-1111-4111-8111-111111111111',
      });
    });

    expect(
      await screen.findByText(/mood-mu naik dari 2 ke 4 — senang teknik ini membantu/i),
    ).toBeInTheDocument();
    expect(screen.getByText('1/2 selesai')).toBeInTheDocument();

    // Lanjut ke kartu 2
    await user.click(screen.getByRole('button', { name: /lanjut ke saran berikutnya/i }));
    expect(await screen.findByText('Sebut 5 benda di sekitarmu')).toBeInTheDocument();
  }, 15_000);

  it('persistensi saat reload: memulihkan completedTodayKeys dan centangan localStorage', async () => {
    localStorage.setItem(
      `mb:coping-steps:${todayLocalDate()}`,
      JSON.stringify({ 'napas-46': [0] }),
    );
    localStorage.setItem('mb:coping-steps:2020-01-01', JSON.stringify({ 'napas-46': [1] }));

    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/me')) return new Response('{}', { status: 401 });
      if (url.includes('/coping/suggestions')) {
        return new Response(
          JSON.stringify(buildSuggestionsResponse({ completedTodayKeys: ['napas-46'] })),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<CopingPage />, { initialEntries: ['/coping'] });

    expect(await screen.findByText('1/2 selesai')).toBeInTheDocument();
    expect(screen.getByText('Sudah selesai hari ini')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /tarik napas 4 hitungan/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(localStorage.getItem('mb:coping-steps:2020-01-01')).toBeNull();
  });

  it('data kosong / belum check-in: menampilkan ajakan ke /checkin baik dari context maupun 409 CHECKIN_REQUIRED', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/me')) return new Response('{}', { status: 401 });
      if (url.includes('/coping/suggestions')) {
        return new Response(
          JSON.stringify(buildSuggestionsResponse({ hasCheckin: false, checkinId: null })),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<CopingPage />, { initialEntries: ['/coping'] });
    await screen.findByText('Tarik napas 4 hitungan');
    await user.click(screen.getByRole('button', { name: /selesai, beri penilaian/i }));

    expect(
      await screen.findByText(/check-in dulu untuk menyimpan progresmu/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /check-in sekarang/i })).toHaveAttribute(
      'href',
      '/checkin',
    );
  });

  it('menampilkan ajakan ke /checkin bila POST /coping/ratings membalas 409 CHECKIN_REQUIRED', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/me')) return new Response('{}', { status: 401 });
      if (url.includes('/coping/suggestions')) {
        return new Response(JSON.stringify(buildSuggestionsResponse()), { status: 200 });
      }
      if (url.endsWith('/coping/ratings') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            status: 'error',
            error: {
              code: 'CHECKIN_REQUIRED',
              message: 'Check-in terlebih dahulu sebelum menilai coping.',
            },
          }),
          { status: 409 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<CopingPage />, { initialEntries: ['/coping'] });
    await screen.findByText('Tarik napas 4 hitungan');
    await user.click(screen.getByRole('button', { name: /selesai, beri penilaian/i }));
    await user.click(screen.getByRole('button', { name: /4.*baik/i }));
    await user.click(screen.getByRole('button', { name: /simpan penilaian/i }));

    expect(
      await screen.findByText(/check-in dulu untuk menyimpan progresmu/i),
    ).toBeInTheDocument();
  });

  it('validasi form (> 280 karakter) dan error server 500 mempertahankan isian', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/me')) return new Response('{}', { status: 401 });
      if (url.includes('/coping/suggestions')) {
        return new Response(JSON.stringify(buildSuggestionsResponse()), { status: 200 });
      }
      if (url.endsWith('/coping/ratings') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            status: 'error',
            error: { code: 'INTERNAL_ERROR', message: 'Server sedang sibuk.' },
          }),
          { status: 500 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<CopingPage />, { initialEntries: ['/coping'] });
    await screen.findByText('Tarik napas 4 hitungan');
    await user.click(screen.getByRole('button', { name: /selesai, beri penilaian/i }));
    await user.click(screen.getByRole('button', { name: /3.*netral/i }));

    const noteField = screen.getByLabelText(/catatan singkat/i);
    await user.click(noteField);
    await user.paste('a'.repeat(281));
    await user.click(screen.getByRole('button', { name: /simpan penilaian/i }));
    expect(await screen.findByText(/catatan singkat maksimal 280 karakter/i)).toBeInTheDocument();

    await user.clear(noteField);
    await user.click(noteField);
    await user.paste('Coba simpan lagi');
    await user.click(screen.getByRole('button', { name: /simpan penilaian/i }));
    expect(await screen.findByText(/server sedang sibuk/i)).toBeInTheDocument();
    expect(noteField).toHaveValue('Coba simpan lagi');
  }, 15_000);

  it('percabangan REQ-F6-05 & F11: suggestAnother, considerProfessionalHelp, dan SafetyGate', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/me')) return new Response('{}', { status: 401 });
      if (url.includes('/coping/suggestions')) {
        if (url.includes('recentKeys=napas-46')) {
          return new Response(
            JSON.stringify(
              buildSuggestionsResponse({
                suggestions: [MOCK_SUGGESTIONS[1]!, MOCK_SUGGESTIONS[0]!],
                completedTodayKeys: ['napas-46'],
              }),
            ),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify(buildSuggestionsResponse()), { status: 200 });
      }
      if (url.endsWith('/coping/ratings') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              id: 'r-2',
              suggestionKey: 'napas-46',
              checkinId: '11111111-1111-4111-8111-111111111111',
              moodBefore: 2,
              moodAfter: 2,
              delta: 0,
              improved: false,
              suggestAnother: true,
              unhelpfulStreak: 3,
              considerProfessionalHelp: true,
              localDate: '2026-12-16',
              createdAt: '2026-12-16T03:05:00Z',
            },
            safety: {
              triggered: true,
              tier: 2,
              reasons: ['TEXT_MATCH'],
              screen: 'crisis',
            },
          }),
          { status: 201 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<CopingPage />, { initialEntries: ['/coping'] });
    await screen.findByText('Tarik napas 4 hitungan');
    await user.click(screen.getByRole('button', { name: /selesai, beri penilaian/i }));
    await user.click(screen.getByRole('button', { name: /2.*buruk/i }));
    await user.click(screen.getByRole('button', { name: /simpan penilaian/i }));

    expect(
      await screen.findByText(/tidak apa-apa kalau cara ini belum terasa cocok/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /buka bantuan sekarang/i })).toHaveAttribute(
      'href',
      '/bantuan/sekarang',
    );
    expect(safetyStore.getSnapshot().active).toEqual({
      triggered: true,
      tier: 2,
      reasons: ['TEXT_MATCH'],
      screen: 'crisis',
    });

    // Klik "Coba saran lain" -> memanggil GET /coping/suggestions?recentKeys=napas-46
    await user.click(screen.getByRole('button', { name: /coba saran lain/i }));
    expect(await screen.findByText('Sebut 5 benda di sekitarmu')).toBeInTheDocument();
  });
});
