import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { TrendRange } from '../../common/api/types';
import {
  formatDateId,
  formatFullWeekdayId,
  formatShortWeekdayMixedId,
} from '../../common/lib/date';
import { Card } from '../../common/ui';
import { useAssessmentsHistoryQuery } from '../assessment/api';
import { useMetaQuery } from '../auth/api';
import { useCheckinsRangeQuery } from '../checkin/api';
import { useCopingStatsQuery } from '../coping/api';
import { CopingStatsCard } from '../coping/components/CopingStatsCard';
import { useDailyInsightsQuery } from '../insights/api';
import { InsightsSection } from '../insights/InsightsSection';
import { useTrendsQuery } from './api';
import { CheckinHistoryCard } from './components/CheckinHistoryCard';
import { TrendLineChartCard, type ChartTrendPoint } from './components/TrendLineChartCard';
import { WeeklyComparisonCard } from './components/WeeklyComparisonCard';

export function TrendsPage() {
  const [range, setRange] = useState<TrendRange>('week');
  const { data: meta } = useMetaQuery();
  const { data, isLoading, isError, refetch } = useTrendsQuery(range);
  const { data: assessments } = useAssessmentsHistoryQuery();
  const { data: insights } = useDailyInsightsQuery();
  const fromDate = data?.startDate ?? '';
  const toDate = data?.endDate ?? '';
  const checkinsRange = useCheckinsRangeQuery(fromDate, toDate, Boolean(fromDate && toDate));
  const copingStats = useCopingStatsQuery(30);

  const chartData: ChartTrendPoint[] =
    data?.series.map((point) => ({
      ...point,
      label: range === 'week' ? formatShortWeekdayMixedId(point.date) : point.date.slice(5),
      fullDate: formatDateId(point.date),
      isGap: point.stress === null && point.mood === null && point.energy === null,
    })) ?? [];

  const gapDays = chartData.filter((d) => d.isGap);
  const gapSummaryNames = gapDays
    .slice(0, 2)
    .map((d) => formatFullWeekdayId(d.date))
    .join(', ');

  const weekly = data?.weeklyComparison;
  const currentAvg = weekly?.currentWeek.avgStress ?? null;
  const prevAvg = weekly?.previousWeek.avgStress ?? null;
  const stressDelta = weekly?.stressDelta ?? null;
  const peakDay = weekly?.currentWeek.peakDay ?? null;
  const topTrigger = weekly?.currentWeek.topTriggers[0] ?? null;

  const dominantTriggerLabel = topTrigger
    ? meta?.triggers.find((t) => t.code === topTrigger.category)?.label ?? topTrigger.category
    : '—';

  const latestFollowup = assessments?.followups?.length
    ? assessments.followups[assessments.followups.length - 1]
    : null;

  const smallSteps =
    insights?.solutions && insights.solutions.length > 0
      ? insights.solutions.slice(0, 2).map((sol, idx) => ({
          id: `sol-${idx}-${sol.title}`,
          title: sol.title,
          description: sol.action,
          to: '/coping',
        }))
      : [
          {
            id: 'step-tasks',
            title: 'Bagi tugas besar jadi langkah kecil 15 menit',
            description: 'Fokus pada satu bagian kecil agar terasa lebih ringan.',
            to: '/coping',
          },
          {
            id: 'step-breath',
            title: 'Coba napas pelan 4-6 sebelum tidur',
            description: 'Tarik napas 4 detik, hembuskan perlahan 6 detik.',
            to: '/coping',
          },
        ];

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-1)] sm:text-[32px]">
          Perkembangan
        </h1>
        <p className="mt-1 text-base text-[var(--text-2)]">Gambaran catatan harianmu</p>
      </header>

      <WeeklyComparisonCard
        currentAvg={currentAvg}
        prevAvg={prevAvg}
        stressDelta={stressDelta}
        peakDate={peakDay?.date ?? null}
        dominantTriggerLabel={dominantTriggerLabel}
      />

      <TrendLineChartCard
        range={range}
        onChangeRange={setRange}
        isLoading={isLoading}
        isError={isError || !data}
        hasAnyData={Boolean(data?.hasAnyData)}
        chartData={chartData}
        gapDays={gapDays}
        gapSummaryNames={gapSummaryNames}
        onRetry={() => void refetch()}
      />

      <CheckinHistoryCard
        items={checkinsRange.data?.items ?? []}
        triggersMeta={meta?.triggers}
        isLoading={isLoading || checkinsRange.isLoading}
        isError={checkinsRange.isError}
        onRetry={() => void checkinsRange.refetch()}
      />

      <CopingStatsCard
        stats={copingStats.data}
        isLoading={copingStats.isLoading}
        isError={copingStats.isError}
        onRetry={() => void copingStats.refetch()}
      />

      <InsightsSection />

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">
          Langkah kecil yang bisa dicoba
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          {smallSteps.map((step) => (
            <Card key={step.id} tone="white" className="flex flex-col justify-between gap-4 p-5">
              <div>
                <h3 className="text-base font-bold leading-snug text-[var(--text-1)]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-2)]">
                  {step.description}
                </p>
              </div>
              <div>
                <Link
                  to={step.to}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--accent-deep)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-deep-hover)] sm:text-sm"
                >
                  Coba saran ini
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <Card tone="white" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="text-base font-bold text-[var(--text-1)]">Pengukuran WHO-5</h2>
          <p className="mt-0.5 text-sm text-[var(--text-2)]">
            Skor awal:{' '}
            <strong className="text-[var(--text-1)]">
              {assessments?.baseline ? `${assessments.baseline.scorePct}/100` : '—'}
            </strong>{' '}
            · Skor ulang terbaru:{' '}
            <strong className="text-[var(--text-1)]">
              {latestFollowup ? `${latestFollowup.scorePct}/100` : '—'}
            </strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/perkembangan/pengukuran"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--accent-deep)] bg-white px-4 py-2 text-xs font-semibold text-[var(--accent-deep)] hover:bg-[var(--accent-tint)] sm:text-sm"
          >
            Lihat perbandingan WHO-5
          </Link>
          <Link
            to="/pengukuran-ulang"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-hover)] sm:text-sm"
          >
            Isi ukur ulang
          </Link>
        </div>
      </Card>

      <p className="text-center text-xs text-[var(--text-2)]">
        Ini gambaran dari catatanmu, bukan diagnosis.
      </p>
    </div>
  );
}
