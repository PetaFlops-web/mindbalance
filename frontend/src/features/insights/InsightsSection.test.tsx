import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import { InsightsSection } from './InsightsSection';

describe('InsightsSection', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('menampilkan AiStatusNote saat status unavailable', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'success',
          data: {
            status: 'unavailable',
            daysWithCheckin: 6,
            required: 5,
            items: [],
            message: 'Ringkasan insight belum tersedia saat ini.',
          },
        }),
        { status: 200 },
      ),
    );

    renderWithProviders(<InsightsSection />);
    expect(await screen.findByText(/ringkasan insight belum tersedia saat ini/i)).toBeInTheDocument();
  });

  it('menampilkan modal "Kenapa muncul ini?" saat insight ready diklik', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/insights')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              status: 'ready',
              daysWithCheckin: 7,
              required: 5,
              items: [
                {
                  id: 'ins-1',
                  type: 'weekday_energy',
                  text: 'Tampaknya energimu paling rendah di hari Senin.',
                },
              ],
              disclaimer: 'Ini gambaran dari catatanmu, bukan diagnosis.',
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/insights/ins-1/explanation')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              insightId: 'ins-1',
              type: 'weekday_energy',
              summaryText: 'Tampaknya energimu paling rendah di hari Senin.',
              explanation: 'Rata-rata energi hari Senin adalah 2.1 dibanding hari lain 3.8.',
              facts: { weekday: 'Senin' },
              disclaimer: 'Ini gambaran dari catatanmu, bukan diagnosis.',
            },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<InsightsSection />);
    expect(await screen.findByText(/tampaknya energimu paling rendah/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /kenapa muncul ini\?/i }));
    await waitFor(() =>
      expect(screen.getByText(/rata-rata energi hari senin adalah 2\.1/i)).toBeInTheDocument(),
    );
  });
});
