import type { TriggerCategory } from '../../config/triggers.js';
import { prisma } from '../../db/prisma.js';
import type { CopingRatingMetricRow } from '../../engines/copingStats.js';
import { toDbDate } from '../../lib/dateUtils.js';
import type { LatestCheckinForCoping } from './coping.types.js';

/**
 * Mengambil check-in terbaru beserta daftar pemicunya khusus milik userId.
 */
export async function findLatestCheckinForCoping(
  userId: string,
): Promise<LatestCheckinForCoping | null> {
  const row = await prisma.checkin.findFirst({
    where: { userId },
    orderBy: [{ localDate: 'desc' }, { createdAt: 'desc' }, { seq: 'desc' }],
    select: {
      id: true,
      mood: true,
      energy: true,
      stress: true,
      localDate: true,
      triggers: {
        orderBy: { category: 'asc' },
        select: { category: true },
      },
    },
  });

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    mood: row.mood,
    energy: row.energy,
    stress: row.stress,
    localDate: row.localDate,
    triggers: row.triggers.map((t) => t.category as TriggerCategory),
  };
}

export async function findCheckinForCopingRating(
  userId: string,
  todayLocalDateStr: string,
  checkinId?: string,
): Promise<
  | { status: 'FOUND'; checkin: { id: string; mood: number; localDate: Date } }
  | { status: 'NOT_FOUND' }
  | { status: 'NO_CHECKIN' }
> {
  if (checkinId) {
    const owned = await prisma.checkin.findFirst({
      where: { id: checkinId, userId },
      select: { id: true, mood: true, localDate: true },
    });
    return owned
      ? { status: 'FOUND', checkin: owned }
      : { status: 'NOT_FOUND' };
  }

  const today = await prisma.checkin.findUnique({
    where: {
      userId_localDate: { userId, localDate: toDbDate(todayLocalDateStr) },
    },
    select: { id: true, mood: true, localDate: true },
  });
  if (today) {
    return { status: 'FOUND', checkin: today };
  }

  const latest = await prisma.checkin.findFirst({
    where: { userId },
    orderBy: [{ localDate: 'desc' }, { createdAt: 'desc' }],
    select: { id: true, mood: true, localDate: true },
  });
  if (!latest) {
    return { status: 'NO_CHECKIN' };
  }
  return { status: 'FOUND', checkin: latest };
}

export async function createCopingRatingRecord(
  userId: string,
  input: {
    suggestionKey: string;
    checkinId: string;
    moodBefore: number;
    moodAfter: number;
    noteEnc: string | null;
    localDateStr: string;
    now: Date;
  },
) {
  return prisma.copingRating.create({
    data: {
      userId,
      suggestionKey: input.suggestionKey,
      checkinId: input.checkinId,
      moodBefore: input.moodBefore,
      moodAfter: input.moodAfter,
      noteEnc: input.noteEnc,
      localDate: toDbDate(input.localDateStr),
      createdAt: input.now,
    },
    select: {
      id: true,
      suggestionKey: true,
      checkinId: true,
      moodBefore: true,
      moodAfter: true,
      localDate: true,
      createdAt: true,
    },
  });
}

export interface ListCopingRatingsOptions {
  fromDateStr?: string;
  toDateStr?: string;
  take?: number;
}

export async function listCopingRatingsForUser(
  userId: string,
  options: ListCopingRatingsOptions = {},
): Promise<CopingRatingMetricRow[]> {
  const localDateFilter: { gte?: Date; lte?: Date } = {};
  if (options.fromDateStr) {
    localDateFilter.gte = toDbDate(options.fromDateStr);
  }
  if (options.toDateStr) {
    localDateFilter.lte = toDbDate(options.toDateStr);
  }

  const rows = await prisma.copingRating.findMany({
    where: {
      userId,
      ...(Object.keys(localDateFilter).length > 0 ? { localDate: localDateFilter } : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    ...(options.take !== undefined ? { take: options.take } : {}),
    select: {
      suggestionKey: true,
      moodBefore: true,
      moodAfter: true,
      localDate: true,
      createdAt: true,
    },
  });

  return rows.map((row) => ({
    suggestionKey: row.suggestionKey,
    moodBefore: row.moodBefore,
    moodAfter: row.moodAfter,
    localDate: row.localDate.toISOString().slice(0, 10),
    createdAt: row.createdAt,
  }));
}
