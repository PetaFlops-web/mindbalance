import { prisma } from '../../db/prisma.js';
import { shiftIsoDate, toDbDate } from '../../lib/dateUtils.js';

/**
 * Mengambil data check-in (+ pemicu & otherContext), aktivitas coping, refleksi,
 * dan seri stres 7 hari terakhir milik userId berakhir pada tanggal target.
 */
export async function getDaySummaryRaw(userId: string, localDateStr: string) {
  const dbDate = toDbDate(localDateStr);
  const windowStart = toDbDate(shiftIsoDate(localDateStr, -6));

  const [checkin, copingRatings, reflection, checkins7d] = await Promise.all([
    prisma.checkin.findUnique({
      where: {
        userId_localDate: {
          userId,
          localDate: dbDate,
        },
      },
      select: {
        id: true,
        mood: true,
        energy: true,
        stress: true,
        otherContextEnc: true,
        updatedAt: true,
        triggers: {
          orderBy: { category: 'asc' },
          select: { category: true },
        },
      },
    }),
    prisma.copingRating.findMany({
      where: {
        userId,
        localDate: dbDate,
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        suggestionKey: true,
        moodBefore: true,
        moodAfter: true,
        createdAt: true,
      },
    }),
    prisma.reflection.findUnique({
      where: {
        userId_localDate: {
          userId,
          localDate: dbDate,
        },
      },
      select: {
        hardEnc: true,
        goodEnc: true,
        updatedAt: true,
      },
    }),
    prisma.checkin.findMany({
      where: {
        userId,
        localDate: {
          gte: windowStart,
          lte: dbDate,
        },
      },
      select: {
        stress: true,
      },
    }),
  ]);

  return {
    checkin,
    copingRatings,
    reflection,
    checkins7d,
  };
}
