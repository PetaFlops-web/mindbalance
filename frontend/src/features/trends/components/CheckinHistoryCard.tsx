import { Link } from 'react-router-dom';
import type { CheckinItem, MetaData } from '../../../common/api/types';
import { formatDateId } from '../../../common/lib/date';
import { Button, Card, MoodDroplet, type MoodDropletVariant } from '../../../common/ui';

export interface CheckinHistoryCardProps {
  items: readonly CheckinItem[];
  triggersMeta?: MetaData['triggers'];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

const MOOD_DROPLET_BY_VALUE: Record<number, MoodDropletVariant> = {
  1: 'cemas',
  2: 'capek',
  3: 'biasa',
  4: 'baik',
  5: 'tenang',
};

export function CheckinHistoryCard({
  items,
  triggersMeta,
  isLoading,
  isError,
  onRetry,
}: CheckinHistoryCardProps) {
  const triggerLabelByCode = new Map(
    (triggersMeta ?? []).map((item) => [item.code, item.label]),
  );

  const sortedItems = [...items].sort((a, b) => {
    if (a.localDate !== b.localDate) {
      return a.localDate < b.localDate ? 1 : -1;
    }
    return b.seq - a.seq;
  });

  return (
    <Card tone="white" className="p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">
            Riwayat check-in pada rentang ini
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-2)] sm:text-sm">
            Catatan kondisi dan pemicu yang kamu pilih per hari
          </p>
        </div>
        {!isLoading && !isError ? (
          <span className="text-xs font-medium text-[var(--text-2)] sm:text-sm">
            {sortedItems.length} catatan
          </span>
        ) : null}
      </div>

      {isLoading ? (
        <div className="mt-4 flex flex-col gap-2.5" role="status" aria-live="polite">
          <div className="h-16 animate-pulse rounded-2xl bg-[var(--surface-soft)]" />
          <div className="h-16 animate-pulse rounded-2xl bg-[var(--surface-soft)]" />
        </div>
      ) : isError ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface-soft)] px-4 py-3">
          <p className="text-sm text-[var(--text-2)]">
            Riwayat check-in belum berhasil dimuat.
          </p>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      ) : sortedItems.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-[var(--surface-soft)] px-4 py-4 text-sm text-[var(--text-2)]">
          Belum ada catatan check-in pada rentang tanggal ini.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {sortedItems.slice(0, 7).map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-3 rounded-2xl bg-[var(--surface-soft)] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-2xs">
                  <MoodDroplet
                    mood={MOOD_DROPLET_BY_VALUE[item.mood] ?? 'biasa'}
                    className="h-6 w-5"
                  />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[var(--text-1)]">
                      {formatDateId(item.localDate)}
                    </p>
                    <span className="text-xs text-[var(--text-2)]">
                      Mood {item.mood}/5 · Energi {item.energy}/5 · Stres {item.stress}/10
                    </span>
                  </div>

                  {item.triggers.length > 0 || item.otherContext ? (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {item.triggers.map((code) => (
                        <span
                          key={code}
                          className="inline-flex rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[var(--text-slate)]"
                        >
                          {triggerLabelByCode.get(code) ?? code}
                        </span>
                      ))}
                      {item.otherContext ? (
                        <span className="text-xs italic text-[var(--text-2)]">
                          “{item.otherContext}”
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>

              <Link
                to={`/ringkasan-hari?date=${encodeURIComponent(item.localDate)}`}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white px-4 py-1.5 text-xs font-semibold text-[var(--accent-deep)] hover:bg-[var(--accent-tint)]"
              >
                Lihat hari
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
