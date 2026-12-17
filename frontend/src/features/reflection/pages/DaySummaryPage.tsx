import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { formatDateId, todayLocalDate } from '../../../common/lib/date';
import { AlertBanner, Button, Card, LoadingState } from '../../../common/ui';
import { useDaySummaryQuery } from '../api';

export function DaySummaryPage() {
  const today = todayLocalDate();
  const [searchParams] = useSearchParams();
  const requestedDate = searchParams.get('date');
  const initialDate =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && requestedDate <= today
      ? requestedDate
      : today;

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const { data, isLoading, isError, refetch } = useDaySummaryQuery(selectedDate);

  return (
    <div className="flex w-full flex-col gap-5">
      <Card tone="white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-1)] sm:text-3xl">Ringkasan Hari</h1>
            <p className="mt-1 text-base text-[var(--text-2)]">{formatDateId(selectedDate)}</p>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold text-[var(--text-slate)]">
            <span>Tanggal:</span>
            <input
              type="date"
              max={today}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-white px-4 py-1.5 text-sm font-medium text-[var(--text-1)]"
            />
          </label>
        </div>
      </Card>

      {isLoading ? (
        <LoadingState message="Memuat ringkasan hari..." />
      ) : isError || !data ? (
        <Card className="flex flex-col items-center gap-4 text-center">
          <p className="text-base text-[var(--text-1)]">Belum berhasil memuat ringkasan hari.</p>
          <Button onClick={() => void refetch()}>Coba lagi</Button>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <p className="text-sm text-[var(--text-2)]">Suasana hati</p>
              <p className="mt-1 text-3xl font-bold text-[var(--text-1)]">
                {data.checkin ? `${data.checkin.mood}/5` : '—'}
              </p>
            </Card>
            <Card>
              <p className="text-sm text-[var(--text-2)]">Energi</p>
              <p className="mt-1 text-3xl font-bold text-[var(--text-1)]">
                {data.checkin ? `${data.checkin.energy}/5` : '—'}
              </p>
            </Card>
            <Card>
              <p className="text-sm text-[var(--text-2)]">Stres</p>
              <p className="mt-1 text-3xl font-bold text-[var(--text-1)]">
                {data.checkin ? `${data.checkin.stress}/10` : '—'}
              </p>
            </Card>
          </div>

          <Card tone="white">
            <h2 className="text-lg font-bold text-[var(--text-1)]">Catatan Refleksi</h2>
            {data.reflection && (data.reflection.hard || data.reflection.good) ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="mb-card-soft p-4">
                  <p className="text-sm font-semibold text-[var(--text-2)]">Yang terasa berat</p>
                  <p className="mt-1 text-base text-[var(--text-1)]">
                    {data.reflection.hard ?? 'Tidak diisi'}
                  </p>
                </div>
                <div className="mb-card-soft p-4">
                  <p className="text-sm font-semibold text-[var(--text-2)]">Yang berjalan baik</p>
                  <p className="mt-1 text-base text-[var(--text-1)]">
                    {data.reflection.good ?? 'Tidak diisi'}
                  </p>
                </div>
              </div>
            ) : (
              <AlertBanner tone="info" className="mt-4">
                <p>Belum ada catatan refleksi pada tanggal ini.</p>
              </AlertBanner>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/refleksi"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--accent-border)] bg-white px-5 py-2 text-base font-semibold text-[var(--accent-deep)] hover:bg-[var(--accent-tint)]"
              >
                Isi atau ubah refleksi hari ini
              </Link>
              <Link
                to="/perkembangan"
                className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-5 py-2 text-base font-semibold text-[var(--accent-text)] shadow-xs hover:bg-[var(--accent-hover)]"
              >
                Lihat grafik perkembangan
              </Link>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
