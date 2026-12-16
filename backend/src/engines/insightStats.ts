import { roundTwo, shiftIsoDate } from '../lib/dateUtils.js';
import { computeDailyAverages } from './checkinStats.js';

export const INSIGHT_MIN_DISTINCT_DAYS = 5;
export const INSIGHT_WINDOW_DAYS = 28;
export const INSIGHT_TRIGGER_WINDOW_DAYS = 14;
export const INSIGHT_MAX_ITEMS = 3;

export const INSIGHT_TYPES = [
  'weekly_stress_diff',
  'weekday_energy',
  'stress_trend',
  'top_trigger',
  'focus_stress',
  'coping_helpful',
] as const;

export type InsightType = (typeof INSIGHT_TYPES)[number];

export interface InsightCheckinRow {
  localDate: string;
  mood: number;
  energy: number;
  stress: number;
  triggers: readonly string[];
}

export interface InsightCopingRatingRow {
  suggestionKey: string;
  suggestionTitle: string;
  moodBefore: number;
  moodAfter: number;
}

export interface WeeklyStressDiffFacts {
  direction: 'up' | 'down';
  currentWeekAvg: number;
  previousWeekAvg: number;
  diff: number;
  currentWeekDays: number;
  previousWeekDays: number;
}

export interface WeekdayEnergyFacts {
  weekdayName: string;
  weekdayIndex: number;
  weekdayAvg: number;
  overallAvg: number;
  diff: number;
  observations: number;
}

export interface StressTrendFacts {
  direction: 'up' | 'down';
  firstHalfAvg: number;
  secondHalfAvg: number;
  diff: number;
  firstHalfDays: number;
  secondHalfDays: number;
}

export interface TopTriggerFacts {
  category: string;
  label: string;
  count: number;
  totalCheckins: number;
  sharePct: number;
}

export interface FocusStressFacts {
  correlation: number;
  days: number;
  direction: 'positive' | 'negative';
}

export interface CopingHelpfulFacts {
  suggestionKey: string;
  suggestionTitle: string;
  avgMoodDelta: number;
  ratingsCount: number;
}

export type InsightFactsByType = {
  weekly_stress_diff: WeeklyStressDiffFacts;
  weekday_energy: WeekdayEnergyFacts;
  stress_trend: StressTrendFacts;
  top_trigger: TopTriggerFacts;
  focus_stress: FocusStressFacts;
  coping_helpful: CopingHelpfulFacts;
};

export interface InsightCandidate<T extends InsightType = InsightType> {
  id: string;
  type: T;
  effectSize: number;
  facts: InsightFactsByType[T];
}

const WEEKDAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

const TYPE_PRIORITY: Readonly<Record<InsightType, number>> = {
  weekly_stress_diff: 0,
  weekday_energy: 1,
  top_trigger: 2,
  coping_helpful: 3,
  stress_trend: 4,
  focus_stress: 5,
};

function getUtcWeekdayIndex(localDateStr: string): number {
  const parts = localDateStr.split('-');
  const year = Number(parts[0] ?? 0);
  const month = Number(parts[1] ?? 1);
  const day = Number(parts[2] ?? 1);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function detectWeekdayEnergy(
  daily: ReturnType<typeof computeDailyAverages>,
): InsightCandidate<'weekday_energy'> | null {
  if (daily.length === 0) {
    return null;
  }

  let overallSum = 0;
  const buckets = new Map<number, { sum: number; count: number }>();

  for (const day of daily) {
    overallSum += day.energyAvg;
    const weekday = getUtcWeekdayIndex(day.localDate);
    const prev = buckets.get(weekday);
    if (prev) {
      prev.sum += day.energyAvg;
      prev.count += 1;
    } else {
      buckets.set(weekday, { sum: day.energyAvg, count: 1 });
    }
  }

  const overallAvg = overallSum / daily.length;
  let best: {
    weekdayIndex: number;
    weekdayAvg: number;
    diff: number;
    observations: number;
  } | null = null;

  for (const [weekdayIndex, agg] of buckets.entries()) {
    if (agg.count < 2) {
      continue;
    }
    const weekdayAvg = agg.sum / agg.count;
    const diff = overallAvg - weekdayAvg;
    if (diff < 0.5) {
      continue;
    }
    if (
      !best ||
      diff > best.diff ||
      (diff === best.diff && weekdayIndex < best.weekdayIndex)
    ) {
      best = {
        weekdayIndex,
        weekdayAvg,
        diff,
        observations: agg.count,
      };
    }
  }

  if (!best) {
    return null;
  }

  const weekdayName = WEEKDAY_NAMES_ID[best.weekdayIndex] ?? 'Senin';
  return {
    id: 'fact_weekday_energy',
    type: 'weekday_energy',
    effectSize: best.diff / 4,
    facts: {
      weekdayName,
      weekdayIndex: best.weekdayIndex,
      weekdayAvg: roundTwo(best.weekdayAvg),
      overallAvg: roundTwo(overallAvg),
      diff: roundTwo(best.diff),
      observations: best.observations,
    },
  };
}

function detectWeeklyStressDiff(
  daily: ReturnType<typeof computeDailyAverages>,
  endDate: string,
): InsightCandidate<'weekly_stress_diff'> | null {
  const currentStart = shiftIsoDate(endDate, -6);
  const previousEnd = shiftIsoDate(endDate, -7);
  const previousStart = shiftIsoDate(endDate, -13);

  const currentWeek = daily.filter(
    (d) => d.localDate >= currentStart && d.localDate <= endDate,
  );
  const previousWeek = daily.filter(
    (d) => d.localDate >= previousStart && d.localDate <= previousEnd,
  );

  if (currentWeek.length < 3 || previousWeek.length < 3) {
    return null;
  }

  const currentWeekAvg =
    currentWeek.reduce((acc, item) => acc + item.stressAvg, 0) / currentWeek.length;
  const previousWeekAvg =
    previousWeek.reduce((acc, item) => acc + item.stressAvg, 0) / previousWeek.length;

  const delta = currentWeekAvg - previousWeekAvg;
  const absDiff = Math.abs(delta);
  if (absDiff < 0.8) {
    return null;
  }

  return {
    id: 'fact_weekly_stress_diff',
    type: 'weekly_stress_diff',
    effectSize: absDiff / 9,
    facts: {
      direction: delta > 0 ? 'up' : 'down',
      currentWeekAvg: roundTwo(currentWeekAvg),
      previousWeekAvg: roundTwo(previousWeekAvg),
      diff: roundTwo(absDiff),
      currentWeekDays: currentWeek.length,
      previousWeekDays: previousWeek.length,
    },
  };
}

function detectTopTrigger(
  rows: readonly InsightCheckinRow[],
  triggerLabels: Readonly<Record<string, string>>,
  endDate: string,
): InsightCandidate<'top_trigger'> | null {
  const windowStart = shiftIsoDate(endDate, -(INSIGHT_TRIGGER_WINDOW_DAYS - 1));
  const recentRows = rows.filter(
    (row) => row.localDate >= windowStart && row.localDate <= endDate,
  );

  const totalCheckins = recentRows.length;
  if (totalCheckins === 0) {
    return null;
  }

  const counts = new Map<string, number>();
  for (const row of recentRows) {
    const uniqueForCheckin = new Set(row.triggers);
    for (const category of uniqueForCheckin) {
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
  }

  let best: { category: string; count: number; sharePct: number } | null = null;
  for (const [category, count] of counts.entries()) {
    const sharePct = (count / totalCheckins) * 100;
    if (count < 2 || sharePct < 35) {
      continue;
    }
    if (
      !best ||
      count > best.count ||
      (count === best.count && category.localeCompare(best.category) < 0)
    ) {
      best = { category, count, sharePct };
    }
  }

  if (!best) {
    return null;
  }

  return {
    id: 'fact_top_trigger',
    type: 'top_trigger',
    effectSize: best.sharePct / 100,
    facts: {
      category: best.category,
      label: triggerLabels[best.category] ?? best.category,
      count: best.count,
      totalCheckins,
      sharePct: roundTwo(best.sharePct),
    },
  };
}

function detectCopingHelpful(
  copingRatings: readonly InsightCopingRatingRow[],
): InsightCandidate<'coping_helpful'> | null {
  if (copingRatings.length === 0) {
    return null;
  }

  const agg = new Map<
    string,
    { title: string; deltaSum: number; count: number }
  >();

  for (const rating of copingRatings) {
    const prev = agg.get(rating.suggestionKey) ?? {
      title: rating.suggestionTitle,
      deltaSum: 0,
      count: 0,
    };
    prev.deltaSum += rating.moodAfter - rating.moodBefore;
    prev.count += 1;
    agg.set(rating.suggestionKey, prev);
  }

  let best: {
    suggestionKey: string;
    suggestionTitle: string;
    avgMoodDelta: number;
    ratingsCount: number;
  } | null = null;

  for (const [suggestionKey, stat] of agg.entries()) {
    const avgMoodDelta = stat.deltaSum / stat.count;
    if (stat.count < 2 || avgMoodDelta < 1) {
      continue;
    }
    if (
      !best ||
      avgMoodDelta > best.avgMoodDelta ||
      (avgMoodDelta === best.avgMoodDelta && stat.count > best.ratingsCount) ||
      (avgMoodDelta === best.avgMoodDelta &&
        stat.count === best.ratingsCount &&
        suggestionKey.localeCompare(best.suggestionKey) < 0)
    ) {
      best = {
        suggestionKey,
        suggestionTitle: stat.title,
        avgMoodDelta,
        ratingsCount: stat.count,
      };
    }
  }

  if (!best) {
    return null;
  }

  return {
    id: 'fact_coping_helpful',
    type: 'coping_helpful',
    effectSize: Math.min(1, best.avgMoodDelta / 4),
    facts: {
      suggestionKey: best.suggestionKey,
      suggestionTitle: best.suggestionTitle,
      avgMoodDelta: roundTwo(best.avgMoodDelta),
      ratingsCount: best.ratingsCount,
    },
  };
}

/**
 * Menghitung kandidat fakta insight dari check-in jendela 28 hari dan rating coping
 * (4 detektor aktif: `weekly_stress_diff`, `weekday_energy`,
 * `top_trigger` 7-14 hari, dan `coping_helpful`).
 */
export function computeInsightCandidates(input: {
  rows: readonly InsightCheckinRow[];
  triggerLabels: Readonly<Record<string, string>>;
  copingRatings?: readonly InsightCopingRatingRow[];
  endDate?: string;
  maxItems?: number;
}): InsightCandidate[] {
  const maxItems = input.maxItems ?? INSIGHT_MAX_ITEMS;
  const daily = computeDailyAverages(input.rows);
  const resolvedEndDate =
    input.endDate ?? daily.at(-1)?.localDate ?? '1970-01-01';

  const candidates: InsightCandidate[] = [];
  const weeklyStressDiff = detectWeeklyStressDiff(daily, resolvedEndDate);
  if (weeklyStressDiff) {
    candidates.push(weeklyStressDiff);
  }

  const weekdayEnergy = detectWeekdayEnergy(daily);
  if (weekdayEnergy) {
    candidates.push(weekdayEnergy);
  }

  const topTrigger = detectTopTrigger(
    input.rows,
    input.triggerLabels,
    resolvedEndDate,
  );
  if (topTrigger) {
    candidates.push(topTrigger);
  }

  const copingHelpful = detectCopingHelpful(input.copingRatings ?? []);
  if (copingHelpful) {
    candidates.push(copingHelpful);
  }

  return candidates
    .sort((a, b) => {
      if (b.effectSize !== a.effectSize) {
        return b.effectSize - a.effectSize;
      }
      return TYPE_PRIORITY[a.type] - TYPE_PRIORITY[b.type];
    })
    .slice(0, maxItems);
}
