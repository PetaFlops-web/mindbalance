import { roundTwo } from '../lib/dateUtils.js';

export const MAX_CHECKINS_PER_DAY = 1;
export const LOW_ENERGY_MAX = 2;
export const HIGH_STRESS_MIN = 8;

export interface CheckinContext {
  energyLow: boolean;
  stressHigh: boolean;
}

export interface CheckinMetricRow {
  localDate: string;
  mood: number;
  energy: number;
  stress: number;
}

export interface DailyCheckinAverage {
  localDate: string;
  moodAvg: number;
  energyAvg: number;
  stressAvg: number;
  count: number;
}

/**
 * Menghitung sinyal percabangan UI/alur dari energi (1-2) dan stres (8-10)
 * tanpa menduplikasi ambang di klien.
 */
export function deriveCheckinContext(input: {
  energy: number;
  stress: number;
}): CheckinContext {
  return {
    energyLow: input.energy <= LOW_ENERGY_MAX,
    stressHigh: input.stress >= HIGH_STRESS_MIN,
  };
}

/**
 * Menghitung rata-rata suasana hati, energi, dan stres per tanggal lokal WIB.
 */
export function computeDailyAverages(
  rows: readonly CheckinMetricRow[],
): DailyCheckinAverage[] {
  const buckets = new Map<
    string,
    { moodSum: number; energySum: number; stressSum: number; count: number }
  >();

  for (const row of rows) {
    const existing = buckets.get(row.localDate);
    if (existing) {
      existing.moodSum += row.mood;
      existing.energySum += row.energy;
      existing.stressSum += row.stress;
      existing.count += 1;
    } else {
      buckets.set(row.localDate, {
        moodSum: row.mood,
        energySum: row.energy,
        stressSum: row.stress,
        count: 1,
      });
    }
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([localDate, agg]) => ({
      localDate,
      moodAvg: roundTwo(agg.moodSum / agg.count),
      energyAvg: roundTwo(agg.energySum / agg.count),
      stressAvg: roundTwo(agg.stressSum / agg.count),
      count: agg.count,
    }));
}
