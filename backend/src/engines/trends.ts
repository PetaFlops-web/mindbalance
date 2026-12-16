import type { TriggerCategory } from '../config/triggers.js';
import { roundTwo, shiftIsoDate } from '../lib/dateUtils.js';
import { computeDailyAverages, type CheckinMetricRow } from './checkinStats.js';

export { shiftIsoDate };

export type TrendRange = 'week' | 'month';

export interface TrendWindow {
  range: TrendRange;
  startDate: string;
  endDate: string;
  dates: string[];
}

export interface TrendPoint {
  date: string;
  mood: number | null;
  energy: number | null;
  stress: number | null;
  hasCheckin: boolean;
}

export interface CheckinWithTriggersRow extends CheckinMetricRow {
  triggers: readonly TriggerCategory[];
}

export interface WeeklyTopTrigger {
  category: TriggerCategory;
  label: string;
  count: number;
}

export interface WeeklyPeakDay {
  date: string;
  stress: number;
}

export interface WeeklySummarySnapshot {
  start: string;
  end: string;
  avgStress: number | null;
  avgMood: number | null;
  avgEnergy: number | null;
  daysLogged: number;
  peakDay: WeeklyPeakDay | null;
  topTriggers: WeeklyTopTrigger[];
}

export type WeeklyStressDirection = 'higher' | 'lower' | 'same' | 'insufficient_data';

export interface WeeklyComparison {
  currentWeek: WeeklySummarySnapshot;
  previousWeek: WeeklySummarySnapshot;
  stressDelta: number | null;
  direction: WeeklyStressDirection;
}

export interface TrendSeriesOutput {
  range: TrendRange;
  startDate: string;
  endDate: string;
  hasAnyData: boolean;
  series: TrendPoint[];
  weeklyComparison: WeeklyComparison;
}

function parseUtcDate(dateStr: string): Date {
  const parts = dateStr.split('-');
  const year = Number(parts[0] ?? 0);
  const month = Number(parts[1] ?? 1);
  const day = Number(parts[2] ?? 1);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Menghitung rentang kalender inklusif 7 hari (`week`) atau 30 hari (`month`)
 * yang berakhir pada `endDate` (format YYYY-MM-DD) secara kronologis naik.
 */
export function resolveTrendWindow(endDate: string, range: TrendRange): TrendWindow {
  const days = range === 'month' ? 30 : 7;
  const endUtc = parseUtcDate(endDate);
  const dates: string[] = [];

  for (let offset = -(days - 1); offset <= 0; offset += 1) {
    const cursor = new Date(endUtc.getTime());
    cursor.setUTCDate(cursor.getUTCDate() + offset);
    dates.push(cursor.toISOString().slice(0, 10));
  }

  return {
    range,
    startDate: dates[0] ?? endDate,
    endDate,
    dates,
  };
}

function summarizeWeek(
  rows: readonly CheckinWithTriggersRow[],
  start: string,
  end: string,
  triggerLabels?: Readonly<Partial<Record<TriggerCategory, string>>>,
): WeeklySummarySnapshot {
  const inRange = rows.filter((row) => row.localDate >= start && row.localDate <= end);
  const daily = computeDailyAverages(inRange);

  if (daily.length === 0) {
    return {
      start,
      end,
      avgStress: null,
      avgMood: null,
      avgEnergy: null,
      daysLogged: 0,
      peakDay: null,
      topTriggers: [],
    };
  }

  let stressSum = 0;
  let moodSum = 0;
  let energySum = 0;
  let peakDay: WeeklyPeakDay | null = null;

  for (const day of daily) {
    stressSum += day.stressAvg;
    moodSum += day.moodAvg;
    energySum += day.energyAvg;
    if (
      peakDay === null ||
      day.stressAvg > peakDay.stress ||
      (day.stressAvg === peakDay.stress && day.localDate > peakDay.date)
    ) {
      peakDay = { date: day.localDate, stress: day.stressAvg };
    }
  }

  const triggerCounts = new Map<TriggerCategory, number>();
  for (const row of inRange) {
    for (const category of row.triggers) {
      triggerCounts.set(category, (triggerCounts.get(category) ?? 0) + 1);
    }
  }

  const topTriggers: WeeklyTopTrigger[] = Array.from(triggerCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([category, count]) => ({
      category,
      label: triggerLabels?.[category] ?? category,
      count,
    }));

  return {
    start,
    end,
    avgStress: roundTwo(stressSum / daily.length),
    avgMood: roundTwo(moodSum / daily.length),
    avgEnergy: roundTwo(energySum / daily.length),
    daysLogged: daily.length,
    peakDay,
    topTriggers,
  };
}

/**
 * Membandingkan ringkasan minggu berjalan (7 hari hingga `endDate`)
 * terhadap 7 hari sebelumnya untuk panel `weeklyComparison`.
 */
export function computeWeeklyComparison(input: {
  rows: readonly CheckinWithTriggersRow[];
  endDate: string;
  triggerLabels?: Readonly<Partial<Record<TriggerCategory, string>>>;
}): WeeklyComparison {
  const currentEnd = input.endDate;
  const currentStart = shiftIsoDate(currentEnd, -6);
  const previousEnd = shiftIsoDate(currentEnd, -7);
  const previousStart = shiftIsoDate(currentEnd, -13);

  const currentWeek = summarizeWeek(
    input.rows,
    currentStart,
    currentEnd,
    input.triggerLabels,
  );
  const previousWeek = summarizeWeek(
    input.rows,
    previousStart,
    previousEnd,
    input.triggerLabels,
  );

  if (currentWeek.avgStress === null || previousWeek.avgStress === null) {
    return {
      currentWeek,
      previousWeek,
      stressDelta: null,
      direction: 'insufficient_data',
    };
  }

  const stressDelta = roundTwo(currentWeek.avgStress - previousWeek.avgStress);
  const direction: WeeklyStressDirection =
    stressDelta > 0 ? 'higher' : stressDelta < 0 ? 'lower' : 'same';

  return {
    currentWeek,
    previousWeek,
    stressDelta,
    direction,
  };
}

/**
 * Menyusun deret tren harian dengan celah `null` pada tanggal tanpa check-in
 * serta perbandingan minggu berjalan vs minggu lalu.
 */
export function buildTrendSeries(input: {
  rows: readonly CheckinWithTriggersRow[];
  endDate: string;
  range: TrendRange;
  triggerLabels?: Readonly<Partial<Record<TriggerCategory, string>>>;
}): TrendSeriesOutput {
  const window = resolveTrendWindow(input.endDate, input.range);
  const rangeRows = input.rows.filter(
    (row) => row.localDate >= window.startDate && row.localDate <= window.endDate,
  );
  const averages = computeDailyAverages(rangeRows);
  const byDate = new Map(averages.map((item) => [item.localDate, item]));

  let hasAnyData = false;
  const series: TrendPoint[] = window.dates.map((date) => {
    const avg = byDate.get(date);
    if (!avg) {
      return {
        date,
        mood: null,
        energy: null,
        stress: null,
        hasCheckin: false,
      };
    }

    hasAnyData = true;
    return {
      date,
      mood: avg.moodAvg,
      energy: avg.energyAvg,
      stress: avg.stressAvg,
      hasCheckin: true,
    };
  });

  const weeklyComparison = computeWeeklyComparison({
    rows: input.rows,
    endDate: input.endDate,
    triggerLabels: input.triggerLabels,
  });

  return {
    range: window.range,
    startDate: window.startDate,
    endDate: window.endDate,
    hasAnyData,
    series,
    weeklyComparison,
  };
}
