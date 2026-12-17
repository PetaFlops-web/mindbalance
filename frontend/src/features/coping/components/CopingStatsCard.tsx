import { Link } from 'react-router-dom';
import type { CopingStatsData } from '../../../common/api/types';
import { AlertBanner, Button, Card } from '../../../common/ui';

export interface CopingStatsCardProps {
  stats?: CopingStatsData;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  compact?: boolean;
}

function formatAvgDelta(delta: number | null): string {
  if (delta === null) return '—';
  const formatted = Math.abs(delta).toFixed(1).replace('.', ',');
  if (delta > 0) return `+${formatted}`;
  if (delta < 0) return `-${formatted}`;
  return '0,0';
}

export function CopingStatsCard({
  stats,
  isLoading,
  isError,
  onRetry,
  compact = false,
}: CopingStatsCardProps) {
  if (compact) {
    if (isLoading || isError || !stats) {
      return null;
    }

    return (
      <div className="rounded-[20px] border border-[var(--border-subtle)] bg-white p-4 shadow-2xs">
        <p className="text-sm font-bold text-[var(--text-1)]">
          Statistik coping ({stats.days} hari)
        </p>
        {stats.totalRatings === 0 ? (
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-2)]">
            Belum ada penilaian coping tersimpan. Selesaikan satu kartu dan beri penilaian untuk
            melihat pola yang paling membantumu.
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-2.5">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[var(--surface-soft)] px-2 py-2">
                <p className="text-xs text-[var(--text-2)]">Dicoba</p>
                <p className="text-base font-bold tabular-nums text-[var(--text-1)]">
                  {stats.totalRatings}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--surface-soft)] px-2 py-2">
                <p className="text-xs text-[var(--text-2)]">Membantu</p>
                <p className="text-base font-bold tabular-nums text-[var(--accent-forest)]">
                  {stats.helpfulCount}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--surface-soft)] px-2 py-2">
                <p className="text-xs text-[var(--text-2)]">Rata Δ mood</p>
                <p className="text-base font-bold tabular-nums text-[var(--text-1)]">
                  {formatAvgDelta(stats.avgDelta)}
                </p>
              </div>
            </div>
            {stats.bySuggestion[0] ? (
              <p className="text-xs text-[var(--text-2)]">
                Paling sering membantu:{' '}
                <strong className="font-semibold text-[var(--text-1)]">
                  {stats.bySuggestion[0].title}
                </strong>{' '}
                ({Math.round(stats.bySuggestion[0].helpfulRate * 100)}%)
              </p>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  return (
    <Card tone="white" className="p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">
            Efektivitas langkah coping
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-2)] sm:text-sm">
            Ringkasan penilaianmu dalam {stats?.days ?? 30} hari terakhir
          </p>
        </div>
        <Link
          to="/coping"
          className="text-xs font-semibold text-[var(--accent-deep)] underline-offset-4 hover:underline sm:text-sm"
        >
          Coba saran coping
        </Link>
      </div>

      {isLoading ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3" role="status" aria-live="polite">
          <div className="h-20 animate-pulse rounded-2xl bg-[var(--surface-soft)]" />
          <div className="h-20 animate-pulse rounded-2xl bg-[var(--surface-soft)]" />
          <div className="h-20 animate-pulse rounded-2xl bg-[var(--surface-soft)]" />
        </div>
      ) : isError || !stats ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface-soft)] px-4 py-3">
          <p className="text-sm text-[var(--text-2)]">
            Statistik coping belum berhasil dimuat.
          </p>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <div className="rounded-2xl bg-[var(--surface-soft)] p-4">
              <p className="text-xs font-medium text-[var(--text-2)] sm:text-sm">Total dinilai</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-1)]">
                {stats.totalRatings}
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--surface-soft)] p-4">
              <p className="text-xs font-medium text-[var(--text-2)] sm:text-sm">Terasa membantu</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--accent-forest)]">
                {stats.helpfulCount}
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--surface-soft)] p-4">
              <p className="text-xs font-medium text-[var(--text-2)] sm:text-sm">
                Rata-rata perubahan mood
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-1)]">
                {formatAvgDelta(stats.avgDelta)}
              </p>
            </div>
          </div>

          {stats.bySuggestion.length > 0 ? (
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {stats.bySuggestion.slice(0, 4).map((item) => (
                <li
                  key={item.suggestionKey}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-white px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--text-1)]">{item.title}</p>
                    <p className="text-xs text-[var(--text-2)]">
                      {item.count} kali dicoba · {item.helpfulCount} membantu
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[var(--accent-tint)] px-3 py-1 text-xs font-semibold text-[var(--accent-forest)]">
                    {Math.round(item.helpfulRate * 100)}%
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[var(--text-2)] sm:text-sm">
              Belum ada penilaian coping dalam 30 hari terakhir.
            </p>
          )}

          {stats.considerProfessionalHelp ? (
            <AlertBanner tone="warm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p>
                  Beberapa langkah terakhir belum terasa meringankan. Kamu bisa membuka menu
                  dukungan profesional kapan pun merasa perlu.
                </p>
                <Link
                  to="/bantuan/sekarang"
                  className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-[var(--text-1)]/20 bg-white px-4 py-1.5 text-xs font-semibold text-[var(--text-1)] hover:bg-[var(--surface-soft)]"
                >
                  Buka bantuan sekarang
                </Link>
              </div>
            </AlertBanner>
          ) : null}
        </div>
      )}
    </Card>
  );
}
