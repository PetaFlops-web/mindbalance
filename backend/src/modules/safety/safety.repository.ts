import { prisma } from '../../db/prisma.js';
import { toDbDate } from '../../lib/dateUtils.js';
import type { SafetyReason } from '../../types/http.js';

/**
 * Mengambil nilai stres tertinggi (MAX) per tanggal lokal WIB milik userId.
 */
export async function getMaxStressForDates(
  userId: string,
  localDates: readonly string[],
): Promise<Map<string, number>> {
  const dbDates = localDates.map(toDbDate);
  const rows = await prisma.checkin.groupBy({
    by: ['localDate'],
    where: {
      userId,
      localDate: { in: dbDates },
    },
    _max: {
      stress: true,
    },
  });

  const result = new Map<string, number>();
  for (const row of rows) {
    if (row._max.stress !== null) {
      result.set(row.localDate.toISOString().slice(0, 10), row._max.stress);
    }
  }
  return result;
}

/**
 * Memeriksa apakah layar tanda bahaya (Tingkat 2) sudah pernah dicatat pada tanggal lokal ini.
 */
export async function hasSafetyEventOnLocalDate(
  userId: string,
  localDateStr: string,
): Promise<boolean> {
  const count = await prisma.safetyEvent.count({
    where: {
      userId,
      localDate: toDbDate(localDateStr),
    },
  });
  return count > 0;
}

export async function recordSafetyEvent(
  userId: string,
  reason: Extract<SafetyReason, 'TEXT_MATCH' | 'STRESS_STREAK' | 'WHO5_LOW'>,
  localDateStr: string,
  createdAt: Date,
): Promise<void> {
  await prisma.safetyEvent.create({
    data: {
      userId,
      reason,
      localDate: toDbDate(localDateStr),
      createdAt,
    },
  });
}
