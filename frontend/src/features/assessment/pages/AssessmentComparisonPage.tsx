import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDateId } from '../../../common/lib/date';
import { AlertBanner, Button, Card } from '../../../common/ui';
import { useAssessmentsHistoryQuery } from '../api';

interface Who5TooltipPayload {
  value?: number;
  payload?: {
    label?: string;
    rawScore?: number;
  };
}

function Who5ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Who5TooltipPayload[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  if (!item) return null;
  return (
    <div className="rounded-2xl bg-[#03677E] px-4 py-2.5 text-white shadow-lg">
      <p className="text-xs font-semibold">Skor indeks: {item.value}/100</p>
      <p className="mt-0.5 text-[11px] text-[#e6f7f5]">
        {item.payload?.label} · skor mentah {item.payload?.rawScore ?? 0}/25
      </p>
    </div>
  );
}

export function AssessmentComparisonPage() {
  const { data, isLoading, isError, refetch } = useAssessmentsHistoryQuery();

  if (isLoading) {
    return (
      <Card className="w-full text-center">
        <p className="text-base text-[#6c6b7e]">Memuat hasil pengukuran WHO-5...</p>
      </Card>
    );
  }

  if (isError || !data) {
    return (
      <Card className="flex w-full flex-col items-center gap-4 text-center">
        <p className="text-base text-[#1b1a29]">Belum berhasil memuat data pengukuran.</p>
        <Button onClick={() => void refetch()}>Coba lagi</Button>
      </Card>
    );
  }

  const latestFollowup = data.followups[data.followups.length - 1] ?? null;
  const chartRows = [
    ...(data.baseline
      ? [
          {
            label: `Awal (${formatDateId(data.baseline.localDate)})`,
            skor: data.baseline.scorePct,
            rawScore: data.baseline.rawScore,
          },
        ]
      : []),
    ...data.followups.map((item, idx) => ({
      label:
        data.followups.length === 1
          ? `Ulang (${formatDateId(item.localDate)})`
          : `Ulang #${idx + 1} (${formatDateId(item.localDate)})`,
      skor: item.scorePct,
      rawScore: item.rawScore,
    })),
  ];

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-normal tracking-tight text-[#1b1a29] sm:text-4xl">
            Perbandingan <span className="font-extrabold">Pengukuran WHO-5</span>
          </h1>
          <p className="mt-1 text-base text-[#6c6b7e]">{data.disclaimer}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/perkembangan"
            className="inline-flex min-h-[44px] items-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-[#38364c] shadow-xs hover:bg-[#f5f4fd]"
          >
            Kembali ke Perkembangan
          </Link>
          <Link
            to="/pengukuran-ulang"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[var(--accent-text)] shadow-xs hover:bg-[var(--accent-hover)]"
          >
            Isi pengukuran ulang
          </Link>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1.55fr_1fr]">
        {/* Kartu kiri: Grafik v2 */}
        <Card className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-1)]">Grafik Sebelum & Sesudah</h2>
              <p className="mt-0.5 text-sm text-[var(--text-2)]">
                Indeks kesejahteraan subjektif WHO-5 (skala 0–100)
              </p>
            </div>
            <span className="rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-forest)]">
              {chartRows.length} catatan pengukuran
            </span>
          </div>

          {chartRows.length > 0 ? (
            <div className="mt-6 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartRows} margin={{ top: 16, right: 12, left: -20, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="4 4" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#3F5866', fontSize: 12, fontWeight: 600 }}
                    dy={8}
                  />
                  <YAxis
                    domain={[0, 100]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#3F5866', fontSize: 12 }}
                  />
                  <Tooltip cursor={{ fill: '#F3F8FB' }} content={<Who5ChartTooltip />} />
                  <Bar
                    dataKey="skor"
                    fill="#03677E"
                    radius={[16, 16, 0, 0]}
                    maxBarSize={84}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <AlertBanner tone="info" className="mt-6">
              <p>Belum ada catatan pengukuran WHO-5.</p>
            </AlertBanner>
          )}

          <div className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-soft)] px-4 py-3 text-xs text-[var(--text-2)]">
            {data.disclaimer} Hasil WHO-5 bukan alat diagnosis medis dan dipakai sebagai refleksi
            perkembanganmu sendiri.
          </div>
        </Card>

        {/* Kolom kanan: Skor & Perubahan v2 */}
        <aside className="flex flex-col gap-4">
          <Card className="p-6">
            <p className="text-xs font-semibold text-[var(--text-2)]">Skor awal</p>
            <p className="mt-1 text-3xl font-bold text-[var(--text-1)]">
              {data.baseline ? data.baseline.scorePct : '—'}
              <span className="text-base font-normal text-[var(--text-2)]">/100</span>
            </p>
            {data.baseline ? (
              <p className="mt-1 text-xs text-[var(--text-2)]">
                Dicatat {formatDateId(data.baseline.localDate)} · mentah {data.baseline.rawScore}/25
              </p>
            ) : null}
          </Card>

          <Card className="p-6">
            <p className="text-xs font-semibold text-[var(--text-2)]">Skor ulang terbaru</p>
            <p className="mt-1 text-3xl font-bold text-[var(--text-1)]">
              {latestFollowup ? latestFollowup.scorePct : '—'}
              <span className="text-base font-normal text-[var(--text-2)]">/100</span>
            </p>
            {data.comparison ? (
              <div className="mt-3 inline-flex rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-forest)]">
                Perubahan:{' '}
                {data.comparison.deltaPct >= 0
                  ? `+${data.comparison.deltaPct}`
                  : data.comparison.deltaPct}{' '}
                poin
              </div>
            ) : (
              <p className="mt-1 text-xs text-[#6c6b7e]">
                Isi pengukuran ulang untuk melihat perbandingan sebelum dan sesudah.
              </p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
