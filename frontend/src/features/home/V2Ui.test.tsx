import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { motionPrefStore } from '../../common/lib/motionPrefStore';
import { renderWithProviders } from '../../test/renderWithProviders';
import { HelpMenuPage } from '../help/pages/HelpMenuPage';
import { ProfilePage } from '../profile/ProfilePage';
import { TrendsPage } from '../trends/TrendsPage';
import { BerandaPage } from './BerandaPage';

describe('Komponen UI v2 (Beranda & Bantuan)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('Beranda_v2 menampilkan Ringkasan Hari, selisih 7 hari, banner lembut saat stres tinggi, dan saran coping', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/me')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              id: 'u-1',
              email: 'mahasiswa@kampus.ac.id',
              timezone: 'Asia/Jakarta',
              consentOk: true,
              baselineDone: true,
              onboardingDone: true,
              aiReflectionConsent: false,
              policyVersion: '1.0.0',
              activePolicyVersion: '1.0.0',
              lastActiveLocalDate: '2026-12-09',
              reassessment: { due: false },
              isSample: false,
              adultConfirmedAt: '2026-12-01T00:00:00Z',
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/checkins/latest')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              checkin: {
                id: 'c-9',
                clientId: '11111111-1111-4111-8111-111111111111',
                mood: 3,
                energy: 2,
                stress: 9,
                localDate: '2026-12-09',
                seq: 1,
                createdAt: '2026-12-09T09:00:00Z',
                context: { energyLow: true, stressHigh: true },
                triggers: ['tugas_tenggat'],
              },
              todayCount: 1,
              maxPerDay: 1,
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/trends?range=week')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              range: 'week',
              startDate: '2026-12-03',
              endDate: '2026-12-09',
              hasAnyData: true,
              series: [],
              weeklyComparison: {
                currentWeek: {
                  start: '2026-12-03',
                  end: '2026-12-09',
                  avgStress: 7.5,
                  avgMood: 3,
                  avgEnergy: 3,
                  daysLogged: 4,
                  peakDay: { date: '2026-12-09', stress: 9 },
                  topTriggers: [],
                },
                previousWeek: {
                  start: '2026-11-26',
                  end: '2026-12-02',
                  avgStress: null,
                  avgMood: null,
                  avgEnergy: null,
                  daysLogged: 0,
                  peakDay: null,
                  topTriggers: [],
                },
                stressDelta: null,
                direction: 'insufficient_data',
              },
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/coping/suggestions')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              context: { mood: 3, energy: 2, stress: 9, energyLow: true, stressHigh: true },
              suggestions: [
                {
                  key: 'breathing_46',
                  title: 'Napas pelan 4-6 (2 menit)',
                  durationSec: 120,
                  steps: ['Tarik 4 detik', 'Hembuskan 6 detik'],
                },
                {
                  key: 'grounding_54321',
                  title: 'Grounding 5-4-3-2-1',
                  durationSec: 180,
                  steps: ['Sebut 5 hal yang dilihat'],
                },
                {
                  key: 'urai-satu-langkah',
                  title: 'Tulis 1 langkah terkecil 5 menit',
                  durationSec: 150,
                  steps: ['Ambil kertas, tulis 1 langkah terkecil'],
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<BerandaPage />, { initialEntries: ['/beranda'] });

    expect(await screen.findByText('Ringkasan Hari Ini')).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: /sudah check-in hari ini/i }),
    ).toBeDisabled();
    expect(screen.getByText('3/5')).toBeInTheDocument();
    expect(screen.getByText('2/5')).toBeInTheDocument();
    expect(screen.getByText('9/10')).toBeInTheDocument();
    expect(screen.queryByText(/perbarui check-in/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/stres 1,5 di atas rata-rata 7 hari/i)).toBeInTheDocument();
    expect(
      screen.getByText(/tidak apa-apa jika hari ini terasa berat/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Napas pelan 4-6 (2 menit)')).toBeInTheDocument();
    expect(screen.getByText('Grounding 5-4-3-2-1')).toBeInTheDocument();
    expect(screen.getByText('Tulis 1 langkah terkecil 5 menit')).toBeInTheDocument();
  });

  it('Bantuan_v2 membuka modal saran Psikolog, Konselor kampus, Puskesmas, dan Orang tepercaya', async () => {
    const user = userEvent.setup();
    renderWithProviders(<HelpMenuPage />, { initialEntries: ['/bantuan'] });

    expect(screen.getByText('Napas pelan 4-6')).toBeInTheDocument();
    expect(screen.getByText('Grounding 5-4-3-2-1')).toBeInTheDocument();

    const cases = [
      { btn: /psikolog/i, modalTitle: /pertimbangkan ngobrol dengan psikolog/i },
      { btn: /konselor kampus/i, modalTitle: /coba sapa konselor kampusmu/i },
      { btn: /puskesmas atau klinik terdekat/i, modalTitle: /kunjungi puskesmas atau klinik terdekat/i },
      { btn: /orang tepercaya/i, modalTitle: /berbagi cerita dengan orang tepercaya/i },
    ];

    for (const c of cases) {
      await user.click(screen.getByRole('button', { name: c.btn }));
      expect(await screen.findByText(c.modalTitle)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /nanti saja/i }));
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
    }
  }, 15_000);

  it('Perkembangan membuka detail insight AI dan alasan saat tombol "Coba saran ini" diklik', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/meta')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: { triggers: [{ code: 'tugas_tenggat', label: 'Tugas dan tenggat' }] },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/checkins?from=')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              items: [
                {
                  id: 'chk-1',
                  clientId: '11111111-1111-4111-8111-111111111111',
                  mood: 4,
                  energy: 3,
                  stress: 6,
                  localDate: '2026-12-09',
                  seq: 1,
                  createdAt: '2026-12-09T08:00:00Z',
                  updatedAt: '2026-12-09T08:05:00Z',
                  context: { energyLow: false, stressHigh: false },
                  triggers: ['tugas_tenggat'],
                  otherContext: 'Revisi BAB 3',
                },
              ],
              dailyAverages: [],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/coping/stats')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              days: 30,
              from: '2026-11-10',
              to: '2026-12-09',
              totalRatings: 4,
              avgDelta: 1.5,
              helpfulCount: 3,
              unhelpfulStreak: 0,
              considerProfessionalHelp: false,
              bySuggestion: [
                {
                  suggestionKey: 'breathing_46',
                  title: 'Napas pelan 4-6',
                  type: 'breathing',
                  count: 3,
                  avgMoodBefore: 2.5,
                  avgMoodAfter: 4.0,
                  avgDelta: 1.5,
                  helpfulCount: 3,
                  helpfulRate: 1,
                },
              ],
              daily: [],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/trends?range=')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              range: 'week',
              startDate: '2026-12-03',
              endDate: '2026-12-09',
              hasAnyData: false,
              series: [],
              weeklyComparison: {
                currentWeek: {
                  start: '2026-12-03',
                  end: '2026-12-09',
                  avgStress: null,
                  avgMood: null,
                  avgEnergy: null,
                  daysLogged: 0,
                  peakDay: null,
                  topTriggers: [],
                },
                previousWeek: {
                  start: '2026-11-26',
                  end: '2026-12-02',
                  avgStress: null,
                  avgMood: null,
                  avgEnergy: null,
                  daysLogged: 0,
                  peakDay: null,
                  topTriggers: [],
                },
                stressDelta: null,
                direction: 'insufficient_data',
              },
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/assessments')) {
        return new Response(
          JSON.stringify({ status: 'success', data: { baseline: null, followups: [] } }),
          { status: 200 },
        );
      }
      if (url.endsWith('/insights')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              status: 'ready',
              daysWithCheckin: 6,
              required: 5,
              items: [
                {
                  id: 'ins-1',
                  type: 'top_trigger',
                  text: 'Tugas dan tenggat paling sering muncul saat stresmu sedang naik.',
                },
              ],
              solutions: [
                {
                  title: 'Bagi Prioritas Tugas',
                  action: 'Tuliskan tiga hal paling penting hari ini.',
                  reason: 'Membantu fokus di tengah tenggat.',
                  source: 'ai',
                },
                {
                  title: 'Ambil Jeda Napas',
                  action: 'Duduk santai sambil merasakan tarikan napas.',
                  reason: 'Menurunkan ketegangan sesaat.',
                  source: 'ai',
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<TrendsPage />, { initialEntries: ['/perkembangan'] });

    expect(await screen.findByText('Bagi Prioritas Tugas')).toBeInTheDocument();
    expect(screen.getByText('Ambil Jeda Napas')).toBeInTheDocument();
    expect(await screen.findByText(/Mood 4\/5 · Energi 3\/5 · Stres 6\/10/i)).toBeInTheDocument();
    expect(screen.getByText('Tugas dan tenggat')).toBeInTheDocument();
    expect(screen.getByText(/Revisi BAB 3/i)).toBeInTheDocument();
    expect(await screen.findByText('Napas pelan 4-6')).toBeInTheDocument();
    expect(screen.getByText('+1,5')).toBeInTheDocument();

    const tryButtons = screen.getAllByRole('button', { name: /coba saran ini/i });
    expect(tryButtons).toHaveLength(2);

    const user = userEvent.setup();
    await user.click(tryButtons[0]!);
    expect(await screen.findByRole('dialog', { name: /bagi prioritas tugas/i })).toBeInTheDocument();
    expect(screen.getByText('Membantu fokus di tengah tenggat.')).toBeInTheDocument();
    expect(
      screen.getAllByText('Tugas dan tenggat paling sering muncul saat stresmu sedang naik.').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: /catat di refleksi/i })).toHaveAttribute(
      'href',
      '/refleksi',
    );
    expect(screen.getByRole('link', { name: /buka latihan coping lain/i })).toHaveAttribute(
      'href',
      '/coping',
    );
    await user.click(screen.getByRole('button', { name: /^tutup$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Uji toggle rentang 30 hari pada TrendLineChartCard
    await user.click(screen.getByRole('button', { name: /30 hari/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/trends?range=month'),
        expect.any(Object),
      );
    });
  });

  it('Bantuan_v2 mematikan animasi skala napas saat mode kurangi gerak aktif', async () => {
    const user = userEvent.setup();
    motionPrefStore.setReduceMotion(true);
    expect(document.documentElement.classList.contains('mb-reduce-motion')).toBe(true);

    renderWithProviders(<HelpMenuPage />, { initialEntries: ['/bantuan'] });
    const startBtns = screen.getAllByRole('button', { name: /mulai panduan/i });
    await user.click(startBtns[0]!);

    const animatedRing = screen.getByText(/^tarik$/i).closest('[aria-live="polite"]');
    expect(animatedRing).toHaveStyle({ transform: 'scale(1)' });

    motionPrefStore.setReduceMotion(false);
    expect(document.documentElement.classList.contains('mb-reduce-motion')).toBe(false);
  });

  it('ProfilePage mengelola mode kurangi gerak dan memvalidasi kata HAPUS saat hapus akun', async () => {
    const user = userEvent.setup();
    motionPrefStore.setReduceMotion(false);
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/me')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              id: 'u-1',
              email: 'rani@kampus.ac.id',
              timezone: 'Asia/Jakarta',
              consentOk: true,
              baselineDone: true,
              onboardingDone: true,
              aiReflectionConsent: false,
              policyVersion: '1.0.0',
              activePolicyVersion: '1.0.0',
              lastActiveLocalDate: '2026-12-16',
              reassessment: { due: false },
              isSample: false,
              adultConfirmedAt: '2026-12-01T00:00:00Z',
            },
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<ProfilePage />, { initialEntries: ['/profil'] });
    expect(await screen.findByText(/rani@kampus\.ac\.id/i)).toBeInTheDocument();

    // Toggle tampilan -> Kurangi gerak
    await user.click(screen.getByRole('button', { name: /tampilan/i }));
    await user.click(screen.getByRole('button', { name: /^aktifkan$/i }));
    expect(motionPrefStore.getSnapshot()).toBe(true);
    await user.keyboard('{Escape}');

    // Buka dialog hapus akun dan uji validasi kata HAPUS
    await user.click(screen.getByRole('button', { name: /hapus semua data/i }));
    await user.type(screen.getByLabelText(/ketik "hapus"/i), 'batal');
    await user.type(screen.getByLabelText(/kata sandi akun/i), 'sandi1234');
    await user.click(screen.getByRole('button', { name: /ya, hapus permanen/i }));
    expect(
      await screen.findByText(/ketik kata hapus dengan huruf besar/i),
    ).toBeInTheDocument();

    motionPrefStore.setReduceMotion(false);
  });
});
