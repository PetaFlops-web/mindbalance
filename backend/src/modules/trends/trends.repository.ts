import type { TriggerCategory } from '../../config/triggers.js';
import { prisma } from '../../db/prisma.js';
import type { CheckinWithTriggersRow } from '../../engines/trends.js';
import { toDbDate } from '../../lib/dateUtils.js';

/**
 * Mengambil metrik check-in beserta pemicu milik `userId` pada rentang tanggal lokal inklusif.
 */
export async function findCheckinMetricsByUserAndDateRange(
  userId: string,
  startDate: string,
  endDate: string,
): Promise<CheckinWithTriggersRow[]> {
  const rows = await prisma.checkin.findMany({
    where: {
      userId,
      localDate: {
        gte: toDbDate(startDate),
        lte: toDbDate(endDate),
      },
    },
    orderBy: [{ localDate: 'asc' }, { seq: 'asc' }],
    select: {
      localDate: true,
      mood: true,
      energy: true,
      stress: true,
      triggers: {
        orderBy: { category: 'asc' },
        select: { category: true },
      },
    },
  });

  return rows.map((row) => ({
    localDate: row.localDate.toISOString().slice(0, 10),
    mood: row.mood,
    energy: row.energy,
    stress: row.stress,
    triggers: row.triggers.map((t) => t.category as TriggerCategory),
  }));
}
