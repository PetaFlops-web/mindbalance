import type { CopingCatalogEntry, CopingType } from '../config/coping.js';
import { roundTwo } from '../lib/dateUtils.js';

const HOURS_TO_MS = 60 * 60 * 1000;

export interface CopingRatingMetricRow {
  suggestionKey: string;
  moodBefore: number;
  moodAfter: number;
  localDate: string;
  createdAt: Date;
}

export interface CopingSuggestionAggregate {
  suggestionKey: string;
  title: string;
  type: CopingType | null;
  count: number;
  avgMoodBefore: number;
  avgMoodAfter: number;
  avgDelta: number;
  helpfulCount: number;
  helpfulRate: number;
}

export interface CopingDailyStat {
  localDate: string;
  count: number;
  avgMoodBefore: number;
  avgMoodAfter: number;
  avgDelta: number;
}

export interface CopingStatsSummary {
  totalRatings: number;
  avgDelta: number | null;
  helpfulCount: number;
  unhelpfulStreak: number;
  considerProfessionalHelp: boolean;
  bySuggestion: CopingSuggestionAggregate[];
  daily: CopingDailyStat[];
}

export function computeBenefitScores(
  rows: readonly CopingRatingMetricRow[],
): Record<string, number> {
  const sums = new Map<string, { sum: number; count: number }>();

  for (const row of rows) {
    const entry = sums.get(row.suggestionKey) ?? { sum: 0, count: 0 };
    entry.sum += row.moodAfter - row.moodBefore;
    entry.count += 1;
    sums.set(row.suggestionKey, entry);
  }

  const result: Record<string, number> = {};
  for (const [key, entry] of sums.entries()) {
    result[key] = roundTwo(entry.sum / entry.count);
  }
  return result;
}

/**
 * Mengembalikan daftar kunci saran yang sudah dinilai dalam jendela cooldown terakhir.
 */
export function extractRecentRatedKeys(
  rows: readonly CopingRatingMetricRow[],
  now: Date,
  cooldownHours = 24,
): string[] {
  const cutoffMs = now.getTime() - cooldownHours * HOURS_TO_MS;
  const keys = new Set<string>();
  for (const row of rows) {
    if (row.createdAt.getTime() >= cutoffMs) {
      keys.add(row.suggestionKey);
    }
  }
  return Array.from(keys);
}

/**
 * Mengambil daftar unik kunci saran coping yang sudah diselesaikan pada tanggal lokal tertentu.
 */
export function extractCompletedKeysForDate(
  rowsNewestFirst: readonly Pick<CopingRatingMetricRow, 'suggestionKey' | 'localDate'>[],
  targetLocalDate: string,
): string[] {
  const keys = new Set<string>();
  for (const row of rowsNewestFirst) {
    if (row.localDate === targetLocalDate) {
      keys.add(row.suggestionKey);
    }
  }
  return Array.from(keys);
}

/**
 * Menghitung panjang streak beruntun terbaru di mana mood tidak membaik (delta <= 0).
 */
export function countTrailingUnhelpfulStreak(
  rowsNewestFirst: readonly Pick<CopingRatingMetricRow, 'moodBefore' | 'moodAfter'>[],
): number {
  let streak = 0;
  for (const row of rowsNewestFirst) {
    if (row.moodAfter - row.moodBefore > 0) {
      break;
    }
    streak += 1;
  }
  return streak;
}

/**
 * Menghitung statistik efektivitas coping per saran dan seri harian.
 */
export function computeCopingStats(
  windowRows: readonly CopingRatingMetricRow[],
  allRowsNewestFirst: readonly CopingRatingMetricRow[],
  catalog: readonly Pick<CopingCatalogEntry, 'key' | 'title' | 'type'>[],
): CopingStatsSummary {
  const catalogByKey = new Map(catalog.map((item) => [item.key, item]));
  const byKey = new Map<
    string,
    { sumBefore: number; sumAfter: number; count: number; helpfulCount: number }
  >();
  const byDate = new Map<
    string,
    { sumBefore: number; sumAfter: number; count: number }
  >();

  let totalDelta = 0;
  let helpfulCount = 0;

  for (const row of windowRows) {
    const delta = row.moodAfter - row.moodBefore;
    totalDelta += delta;
    if (delta > 0) {
      helpfulCount += 1;
    }

    const s = byKey.get(row.suggestionKey) ?? {
      sumBefore: 0,
      sumAfter: 0,
      count: 0,
      helpfulCount: 0,
    };
    s.sumBefore += row.moodBefore;
    s.sumAfter += row.moodAfter;
    s.count += 1;
    if (delta > 0) {
      s.helpfulCount += 1;
    }
    byKey.set(row.suggestionKey, s);

    const d = byDate.get(row.localDate) ?? {
      sumBefore: 0,
      sumAfter: 0,
      count: 0,
    };
    d.sumBefore += row.moodBefore;
    d.sumAfter += row.moodAfter;
    d.count += 1;
    byDate.set(row.localDate, d);
  }

  const bySuggestion: CopingSuggestionAggregate[] = Array.from(byKey.entries())
    .map(([suggestionKey, agg]) => {
      const meta = catalogByKey.get(suggestionKey);
      return {
        suggestionKey,
        title: meta?.title ?? suggestionKey,
        type: meta?.type ?? null,
        count: agg.count,
        avgMoodBefore: roundTwo(agg.sumBefore / agg.count),
        avgMoodAfter: roundTwo(agg.sumAfter / agg.count),
        avgDelta: roundTwo((agg.sumAfter - agg.sumBefore) / agg.count),
        helpfulCount: agg.helpfulCount,
        helpfulRate: Math.round((agg.helpfulCount / agg.count) * 100),
      };
    })
    .sort((a, b) => b.avgDelta - a.avgDelta || b.count - a.count);

  const daily: CopingDailyStat[] = Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([localDate, agg]) => ({
      localDate,
      count: agg.count,
      avgMoodBefore: roundTwo(agg.sumBefore / agg.count),
      avgMoodAfter: roundTwo(agg.sumAfter / agg.count),
      avgDelta: roundTwo((agg.sumAfter - agg.sumBefore) / agg.count),
    }));

  const unhelpfulStreak = countTrailingUnhelpfulStreak(allRowsNewestFirst);

  return {
    totalRatings: windowRows.length,
    avgDelta: windowRows.length > 0 ? roundTwo(totalDelta / windowRows.length) : null,
    helpfulCount,
    unhelpfulStreak,
    considerProfessionalHelp: unhelpfulStreak >= 3,
    bySuggestion,
    daily,
  };
}
