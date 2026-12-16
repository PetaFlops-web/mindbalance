import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TrendPoint, TrendRange } from '../../../common/api/types';
import { AlertBanner, Button, Card } from '../../../common/ui';

export interface ChartTrendPoint extends TrendPoint {
  label: string;
  fullDate: string;
  isGap: boolean;
}

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number | null;
  color?: string;
  payload?: {
    fullDate?: string;
    checkins?: number;
  };
}

function V2ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const first = payload[0];
  const fullDate = first?.payload?.fullDate ?? '';
  const checkins = first?.payload?.checkins ?? 0;

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-white px-4 py-2.5 text-[var(--text-1)] shadow-md">
      <p className="text-xs font-semibold text-[var(--text-2)]">
        {fullDate} · {checkins} check-in
      </p>
      <div className="mt-1 flex flex-col gap-0.5">
        {payload.map((entry) =>
          entry.value !== null && entry.value !== undefined ? (
            <p key={entry.name} className="text-xs font-semibold">
              {entry.name}: {Number(entry.value).toFixed(1).replace('.', ',')}
            </p>
          ) : null,
        )}
      </div>
    </div>
  );
}

export interface TrendLineChartCardProps {
  range: TrendRange;
  onChangeRange: (range: TrendRange) => void;
  isLoading: boolean;
  isError: boolean;
  hasAnyData: boolean;
  chartData: ChartTrendPoint[];
  gapDays: ChartTrendPoint[];
  gapSummaryNames: string;
  onRetry: () => void;
}

export function TrendLineChartCard({
  range,
  onChangeRange,
  isLoading,
  isError,
  hasAnyData,
  chartData,
  gapDays,
  gapSummaryNames,
  onRetry,
}: TrendLineChartCardProps) {
  return (
    <Card tone="white" className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">
          Grafik tren mingguan
        </h2>

        <div
          className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-soft)] p-1"
          role="group"
          aria-label="Rentang waktu tren"
        >
          <button
            type="button"
            aria-pressed={range === 'week'}
            onClick={() => onChangeRange('week')}
            className={[
              'min-h-[44px] rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm',
              range === 'week'
                ? 'bg-white text-[var(--text-1)] shadow-2xs'
                : 'text-[var(--text-2)] hover:text-[var(--text-1)]',
            ].join(' ')}
          >
            7 hari terakhir
          </button>
          <button
            type="button"
            aria-pressed={range === 'month'}
            onClick={() => onChangeRange('month')}
            className={[
              'min-h-[44px] rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm',
              range === 'month'
                ? 'bg-white text-[var(--text-1)] shadow-2xs'
                : 'text-[var(--text-2)] hover:text-[var(--text-1)]',
            ].join(' ')}
          >
            30 hari
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[var(--text-1)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#03677E]" aria-hidden="true" />
          Stres (1–10)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#4FD1C5]" aria-hidden="true" />
          Suasana hati (1–5)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F6C177]" aria-hidden="true" />
          Energi (1–5)
        </span>
      </div>

      {isLoading ? (
        <div className="mt-5 flex h-64 items-center justify-center rounded-2xl bg-[var(--surface-soft)]">
          <p className="text-base text-[var(--text-2)]">Memuat grafik tren...</p>
        </div>
      ) : isError ? (
        <div className="mt-5 flex flex-col items-center gap-4 rounded-2xl bg-[var(--surface-soft)] p-8 text-center">
          <p className="text-base text-[var(--text-1)]">Belum berhasil memuat grafik tren.</p>
          <Button onClick={onRetry}>Coba lagi</Button>
        </div>
      ) : !hasAnyData ? (
        <AlertBanner
          tone="info"
          className="mt-5"
          title="Belum ada data check-in pada rentang ini"
          action={
            <Link
              to="/checkin"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-text)]"
            >
              Mulai check-in
            </Link>
          }
        >
          <p>
            Begitu kamu mulai check-in, grafik rata-rata suasana hati, energi, dan stres akan tampil
            di sini. Hari tanpa catatan ditampilkan sebagai jeda, bukan angka nol.
          </p>
        </AlertBanner>
      ) : (
        <>
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 16, right: 16, left: -24, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#3F5866', fontSize: 12, fontWeight: 500 }}
                  dy={8}
                />
                <YAxis
                  domain={[1, 10]}
                  ticks={[1, 4, 7, 10]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#3F5866', fontSize: 12 }}
                />
                <Tooltip content={<V2ChartTooltip />} />
                {range === 'week'
                  ? gapDays.map((gap) => (
                      <ReferenceArea
                        key={gap.date}
                        x1={gap.label}
                        x2={gap.label}
                        fill="#F3F8FB"
                        fillOpacity={0.95}
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                        label={{
                          value: 'Jeda',
                          position: 'insideTop',
                          fill: '#3F5866',
                          fontSize: 11,
                        }}
                      />
                    ))
                  : null}
                <Line
                  type="monotone"
                  dataKey="stress"
                  name="Stres"
                  stroke="#03677E"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#03677E', strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: '#03677E', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="mood"
                  name="Suasana hati"
                  stroke="#4FD1C5"
                  strokeWidth={2.4}
                  dot={{ r: 4, fill: '#4FD1C5', strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: '#4FD1C5', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="energy"
                  name="Energi"
                  stroke="#F6C177"
                  strokeWidth={2.4}
                  dot={{ r: 4, fill: '#F6C177', strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: '#F6C177', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <p className="mt-3 text-xs text-[var(--text-2)] sm:text-sm">
            {gapDays.length > 0 && range === 'week'
              ? `Hari tanpa catatan (${gapSummaryNames}${gapDays.length > 2 ? ', dll.' : ''}) ditampilkan sebagai jeda, bukan angka nol.`
              : 'Hari tanpa catatan ditampilkan sebagai jeda, bukan angka nol.'}
          </p>
        </>
      )}
    </Card>
  );
}
