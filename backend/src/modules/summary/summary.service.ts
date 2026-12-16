import { loadCopingCatalog } from '../../config/coping.js';
import type { TriggerCategory } from '../../config/triggers.js';
import { localDate } from '../../engines/localDate.js';
import { decryptField } from '../../lib/crypto.js';
import { getDaySummaryRaw } from './summary.repository.js';
import type { DaySummaryQuery } from './summary.schema.js';
import type { DaySummaryData } from './summary.types.js';

import { roundTwo } from '../../lib/dateUtils.js';

/**
 * Menghitung ringkasan hari (check-in, pemicu + otherContext,
 * aktivitas coping + delta mood, refleksi terdekripsi, serta pembanding stres 7 hari).
 */
export async function getDaySummary(
  userId: string,
  timezone: string,
  query: DaySummaryQuery,
): Promise<DaySummaryData> {
  const targetDateStr = query.date ?? localDate(new Date(), timezone);
  const { checkin, copingRatings, reflection, checkins7d } = await getDaySummaryRaw(
    userId,
    targetDateStr,
  );

  const catalogTitleByKey = new Map(
    loadCopingCatalog().map((entry) => [entry.key, entry.title]),
  );

  const sevenDayStressAvg =
    checkins7d.length > 0
      ? roundTwo(
          checkins7d.reduce((sum, item) => sum + item.stress, 0) / checkins7d.length,
        )
      : null;

  const stressDiffFrom7DayAvg =
    checkin !== null && sevenDayStressAvg !== null
      ? roundTwo(checkin.stress - sevenDayStressAvg)
      : null;

  return {
    localDate: targetDateStr,
    checkin: checkin
      ? {
          id: checkin.id,
          mood: checkin.mood,
          energy: checkin.energy,
          stress: checkin.stress,
          updatedAt: checkin.updatedAt.toISOString(),
        }
      : null,
    triggers: checkin
      ? checkin.triggers.map((t) => t.category as TriggerCategory)
      : [],
    otherContext:
      checkin && checkin.otherContextEnc !== null
        ? decryptField(checkin.otherContextEnc)
        : null,
    copingActivities: copingRatings.map((item) => ({
      id: item.id,
      suggestionKey: item.suggestionKey,
      title: catalogTitleByKey.get(item.suggestionKey) ?? item.suggestionKey,
      moodBefore: item.moodBefore,
      moodAfter: item.moodAfter,
      delta: item.moodAfter - item.moodBefore,
      createdAt: item.createdAt.toISOString(),
    })),
    reflection: reflection
      ? {
          hard: reflection.hardEnc !== null ? decryptField(reflection.hardEnc) : null,
          good: reflection.goodEnc !== null ? decryptField(reflection.goodEnc) : null,
          updatedAt: reflection.updatedAt.toISOString(),
        }
      : null,
    stressComparison7d: {
      sevenDayStressAvg,
      stressDiffFrom7DayAvg,
      sampleDays: checkins7d.length,
    },
  };
}
