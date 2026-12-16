import { formatFullWeekdayId } from '../../../common/lib/date';
import { Card } from '../../../common/ui';

export interface WeeklyComparisonCardProps {
  currentAvg: number | null;
  prevAvg: number | null;
  stressDelta: number | null;
  peakDate: string | null;
  dominantTriggerLabel: string;
}

export function WeeklyComparisonCard({
  currentAvg,
  prevAvg,
  stressDelta,
  peakDate,
  dominantTriggerLabel,
}: WeeklyComparisonCardProps) {
  return (
    <Card tone="white" className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">
          Perbandingan stres mingguan
        </h2>

        {stressDelta !== null ? (
          <span
            className={[
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
              stressDelta > 0
                ? 'bg-[var(--warm-bg)] text-[#6b4208]'
                : 'bg-[var(--accent-tint)] text-[var(--accent-forest)]',
            ].join(' ')}
          >
            <span>
              {stressDelta > 0
                ? `+${stressDelta.toFixed(1).replace('.', ',')} dari minggu lalu`
                : stressDelta < 0
                  ? `${stressDelta.toFixed(1).replace('.', ',')} dari minggu lalu`
                  : 'Sama dengan minggu lalu'}
            </span>
          </span>
        ) : (
          <span className="inline-flex rounded-full bg-[var(--surface-soft)] px-3 py-1 text-xs font-medium text-[var(--text-2)]">
            Belum cukup 2 minggu
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-[var(--surface-soft)] p-4">
          <p className="text-xs font-medium text-[var(--text-2)] sm:text-sm">Minggu ini</p>
          <p className="mt-1.5 flex items-baseline gap-1">
            <span className="text-2xl font-bold tabular-nums text-[var(--text-1)] sm:text-[28px]">
              {currentAvg !== null ? currentAvg.toFixed(1).replace('.', ',') : '—'}
            </span>
            <span className="text-xs text-[var(--text-2)] sm:text-sm">/ 10</span>
          </p>
        </div>

        <div className="rounded-2xl bg-[var(--surface-soft)] p-4">
          <p className="text-xs font-medium text-[var(--text-2)] sm:text-sm">Minggu lalu</p>
          <p className="mt-1.5 flex items-baseline gap-1">
            <span className="text-2xl font-bold tabular-nums text-[var(--text-1)] sm:text-[28px]">
              {prevAvg !== null ? prevAvg.toFixed(1).replace('.', ',') : '—'}
            </span>
            <span className="text-xs text-[var(--text-2)] sm:text-sm">/ 10</span>
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 border-t border-[var(--border-subtle)] pt-4 text-sm text-[var(--text-2)] sm:flex sm:flex-wrap sm:items-center sm:gap-6">
        <div className="flex items-center gap-2">
          <svg
            className="h-4 w-4 shrink-0 text-[var(--accent-deep)]"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <rect x="3.5" y="4.5" width="13" height="12" rx="2" />
            <path d="M7 2.5v3m6-3v3M3.5 8.5h13" strokeLinecap="round" />
          </svg>
          <span>
            Hari stres tertinggi:{' '}
            <strong className="font-semibold text-[var(--text-1)]">
              {peakDate ? formatFullWeekdayId(peakDate) : '—'}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <svg
            className="h-4 w-4 shrink-0 text-[var(--accent-deep)]"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="M10 6.5V10l2.5 1.5" strokeLinecap="round" />
          </svg>
          <span>
            Pemicu dominan:{' '}
            <strong className="font-semibold text-[var(--text-1)]">{dominantTriggerLabel}</strong>
          </span>
        </div>
      </div>
    </Card>
  );
}
