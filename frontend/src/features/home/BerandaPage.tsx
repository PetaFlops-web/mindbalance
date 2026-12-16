import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { WarmWelcome } from '../../common/components/WarmWelcome';
import { getTimeGreetingPartId, todayLocalDate } from '../../common/lib/date';
import { Button, Card } from '../../common/ui';
import { ReassessmentBanner } from '../assessment/components/ReassessmentBanner';
import { useMeQuery } from '../auth/api';
import { useLatestCheckinQuery } from '../checkin/api';
import { CheckinFlowModal } from '../checkin/components/CheckinFlowModal';
import { useCopingSuggestionsQuery } from '../coping/api';
import { useTrendsQuery } from '../trends/api';

function CopingItemIcon({ index }: { index: number }): ReactNode {
  if (index === 0) {
    return (
      <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M3 8h9.5a2 2 0 1 0-2-2M3 11.5h12.5a2 2 0 1 1-2 2M3 15h6.5a1.8 1.8 0 1 1-1.8 1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M10 3.5c-2.5 2.7-4 5.2-4 7.7a4 4 0 0 0 8 0c0-2.5-1.5-5-4-7.7Z" strokeLinejoin="round" />
      <path d="M6.2 14.5c-2-1.2-3.2-3-3.2-5 1.7.3 3 1.2 4 2.5m6.8 2.5c2-1.2 3.2-3 3.2-5-1.7.3-3 1.2-4 2.5" strokeLinecap="round" />
    </svg>
  );
}

const FALLBACK_COPING_ITEMS = [
  { key: 'breathing_46', title: 'Napas pelan 4-6 (2 menit)', target: '/bantuan' },
  { key: 'grounding_54321', title: 'Grounding 5-4-3-2-1', target: '/bantuan' },
];

export function BerandaPage() {
  const { data: me } = useMeQuery();
  const { data: latest } = useLatestCheckinQuery();
  const { data: trends } = useTrendsQuery('week');
  const { data: coping } = useCopingSuggestionsQuery();

  const [checkinModalOpen, setCheckinModalOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const timezone = me?.timezone ?? 'Asia/Jakarta';
  const today = todayLocalDate(timezone);
  const timePart = getTimeGreetingPartId(timezone);
  const showWarmWelcome = Boolean(
    me?.lastActiveLocalDate && me.lastActiveLocalDate < today,
  );

  const latestCheckin = latest?.checkin ?? null;
  const maxPerDay = latest?.maxPerDay ?? 1;
  const alreadyCheckedInToday = Boolean(latest && latest.todayCount >= maxPerDay);
  const isStressHigh = Boolean(
    latestCheckin && (latestCheckin.context.stressHigh || latestCheckin.stress >= 8),
  );

  const avgWeekStress = trends?.weeklyComparison.currentWeek.avgStress ?? null;
  let stressComparisonText =
    'Belum ada check-in hari ini. Luangkan 30 detik untuk mencatat kondisimu.';
  if (latestCheckin) {
    if (avgWeekStress !== null) {
      const diff = latestCheckin.stress - avgWeekStress;
      if (Math.abs(diff) < 0.1) {
        stressComparisonText = 'Stres saat ini sejajar dengan rata-rata 7 hari';
      } else if (diff > 0) {
        stressComparisonText = `Stres ${diff.toFixed(1).replace('.', ',')} di atas rata-rata 7 hari`;
      } else {
        stressComparisonText = `Stres ${Math.abs(diff).toFixed(1).replace('.', ',')} di bawah rata-rata 7 hari`;
      }
    } else {
      stressComparisonText = `Check-in ke-${latestCheckin.seq} tersimpan hari ini`;
    }
  }

  const copingItems =
    coping?.suggestions && coping.suggestions.length > 0
      ? coping.suggestions.slice(0, 2).map((item) => ({
          key: item.key,
          title: item.title,
          target: `/coping?key=${encodeURIComponent(item.key)}`,
        }))
      : FALLBACK_COPING_ITEMS;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <WarmWelcome visible={showWarmWelcome} />
      <ReassessmentBanner />

      {/* Header Sapaan & Aksi Check-in */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-1)] sm:text-[32px]">
            Halo, selamat {timePart}
          </h1>
          <p className="mt-1 text-base text-[var(--text-2)]">
            Bagaimana perasaanmu {timePart} ini?
          </p>
        </div>

        {alreadyCheckedInToday ? (
          <Button variant="soft" disabled className="w-full shrink-0 sm:w-auto">
            Sudah check-in hari ini
          </Button>
        ) : (
          <Button
            onClick={() => setCheckinModalOpen(true)}
            className="w-full shrink-0 sm:w-auto"
          >
            <svg
              className="h-4 w-4 sm:hidden"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M4 6h12M4 10h7m-7 4h5m4-2.5 2.5 2.5M14.5 14l2.5-2.5" strokeLinecap="round" />
            </svg>
            <span>Mulai check-in hari ini</span>
          </Button>
        )}
      </section>

      {/* Banner Saran Lembut (muncul saat stres tinggi) */}
      {isStressHigh && !bannerDismissed ? (
        <div
          role="region"
          aria-label="Saran lembut"
          className="flex items-start justify-between gap-3 rounded-[20px] bg-[var(--warm-banner)] px-5 py-4 text-[var(--text-1)] shadow-[var(--shadow-card)] sm:items-center"
        >
          <div className="flex items-start gap-3 sm:items-center">
            <svg
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-1)] sm:mt-0"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="M10 4v2m-4.2-.2 1.4 1.4M14.2 5.8l-1.4 1.4M3 13h14M6 13a4 4 0 0 1 8 0" strokeLinecap="round" />
            </svg>
            <p className="text-sm font-medium leading-relaxed sm:text-[15px]">
              Tidak apa-apa jika hari ini terasa berat. Ambil jeda sebentar—setiap langkah kecil
              tetap sangat berarti.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Tutup saran"
            className="inline-flex h-9 min-h-[44px] w-9 min-w-[44px] shrink-0 items-center justify-center rounded-full text-lg text-[var(--text-1)] hover:bg-black/5 cursor-pointer"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      ) : null}

      {/* Kartu Ringkasan Hari */}
      <Card tone="white" className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">Ringkasan Hari</h2>
          <span className="rounded-full bg-[var(--surface-soft)] px-3 py-1 text-xs font-medium text-[var(--text-2)]">
            Hari ini
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-4">
          <div className="rounded-2xl bg-[var(--surface-soft)] p-3 text-center sm:p-4 sm:text-left">
            <p className="text-xs font-medium text-[var(--text-2)] sm:text-sm">Suasana hati</p>
            <p className="mt-1.5 flex flex-col items-center sm:flex-row sm:items-baseline sm:gap-1.5">
              <span className="text-2xl font-bold tabular-nums text-[var(--text-1)] sm:text-[26px]">
                {latestCheckin ? latestCheckin.mood : '—'}
              </span>
              <span className="text-xs text-[var(--text-2)] sm:text-sm">dari 5</span>
            </p>
          </div>

          <div className="rounded-2xl bg-[var(--surface-soft)] p-3 text-center sm:p-4 sm:text-left">
            <p className="text-xs font-medium text-[var(--text-2)] sm:text-sm">Energi</p>
            <p className="mt-1.5 flex flex-col items-center sm:flex-row sm:items-baseline sm:gap-1.5">
              <span className="text-2xl font-bold tabular-nums text-[var(--text-1)] sm:text-[26px]">
                {latestCheckin ? latestCheckin.energy : '—'}
              </span>
              <span className="text-xs text-[var(--text-2)] sm:text-sm">dari 5</span>
            </p>
          </div>

          <div
            className={[
              'rounded-2xl p-3 text-center sm:p-4 sm:text-left',
              isStressHigh ? 'bg-[var(--warm-bg)]' : 'bg-[var(--surface-soft)]',
            ].join(' ')}
          >
            <p className="text-xs font-medium text-[var(--text-2)] sm:text-sm">Stres</p>
            <p className="mt-1.5 flex flex-col items-center sm:flex-row sm:items-baseline sm:gap-1.5">
              <span className="text-2xl font-bold tabular-nums text-[var(--text-1)] sm:text-[26px]">
                {latestCheckin ? latestCheckin.stress : '—'}
              </span>
              <span className="text-xs text-[var(--text-2)] sm:text-sm">dari 10</span>
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-[var(--surface-soft)] px-3.5 py-2.5 text-xs text-[var(--text-2)] sm:bg-transparent sm:px-0 sm:py-0 sm:text-sm">
          <svg
            className="h-4 w-4 shrink-0 text-[var(--accent-deep)]"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d="M3.5 14 8 9.5l3 3 5.5-5.5M13 7h3.5v3.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{stressComparisonText}</span>
        </div>
      </Card>

      {/* Kartu Saran coping untukmu */}
      <Card tone="white" className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">Saran coping untukmu</h2>
          <span className="text-[var(--accent-deep)] sm:hidden" aria-hidden="true">
            <CopingItemIcon index={1} />
          </span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {copingItems.map((item, idx) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--surface-soft)] px-4 py-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[var(--accent-deep)] shadow-2xs">
                  <CopingItemIcon index={idx} />
                </span>
                <p className="text-sm font-bold leading-snug text-[var(--text-1)] sm:text-[15px]">
                  {item.title}
                </p>
              </div>
              <Link
                to={item.target}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[var(--accent-deep)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-deep-hover)] sm:text-sm"
              >
                Coba saran ini
              </Link>
            </div>
          ))}
        </div>
      </Card>

      <CheckinFlowModal open={checkinModalOpen} onClose={() => setCheckinModalOpen(false)} />
    </div>
  );
}
