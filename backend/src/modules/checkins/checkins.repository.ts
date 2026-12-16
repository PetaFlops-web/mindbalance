import { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { toDbDate } from '../../lib/dateUtils.js';
import { AppError } from '../../lib/httpResponse.js';
import type { CheckinRow, TriggerCategory } from './checkins.types.js';

const CHECKIN_SELECT = {
  id: true,
  clientId: true,
  mood: true,
  energy: true,
  stress: true,
  createdAt: true,
  updatedAt: true,
  localDate: true,
  seq: true,
  otherContextEnc: true,
  triggers: {
    orderBy: { category: 'asc' as const },
    select: { category: true },
  },
};

function toCheckinRow(row: {
  id: string;
  clientId: string;
  mood: number;
  energy: number;
  stress: number;
  createdAt: Date;
  updatedAt: Date;
  localDate: Date;
  seq: number;
  otherContextEnc: string | null;
  triggers?: Array<{ category: string }>;
}): CheckinRow {
  return {
    id: row.id,
    clientId: row.clientId,
    mood: row.mood,
    energy: row.energy,
    stress: row.stress,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    localDate: row.localDate,
    seq: row.seq,
    otherContextEnc: row.otherContextEnc,
    triggers: (row.triggers ?? []).map((t) => t.category as TriggerCategory),
  };
}

export async function findCheckinByClientId(
  userId: string,
  clientId: string,
): Promise<CheckinRow | null> {
  const row = await prisma.checkin.findUnique({
    where: {
      userId_clientId: { userId, clientId },
    },
    select: CHECKIN_SELECT,
  });
  return row ? toCheckinRow(row) : null;
}

export async function createCheckinTransaction(
  userId: string,
  input: {
    clientId: string;
    mood: number;
    energy: number;
    stress: number;
    localDateStr: string;
    now: Date;
  },
): Promise<{
  created: boolean;
  checkin: CheckinRow;
  todayCount: number;
}> {
  const dbDate = toDbDate(input.localDateStr);

  const attempt = async () =>
    prisma.$transaction(async (tx) => {
      const [existingByClient, existingToday] = await Promise.all([
        tx.checkin.findUnique({
          where: {
            userId_clientId: { userId, clientId: input.clientId },
          },
          select: CHECKIN_SELECT,
        }),
        tx.checkin.findUnique({
          where: {
            userId_localDate: { userId, localDate: dbDate },
          },
          select: CHECKIN_SELECT,
        }),
      ]);

      if (existingByClient) {
        return {
          created: false,
          checkin: toCheckinRow(existingByClient),
          todayCount: existingToday ? 1 : 0,
        };
      }

      if (existingToday) {
        throw new AppError(
          409,
          'MAX_CHECKINS_PER_DAY',
          'Hari ini sudah mencapai batas 1 kali check-in.',
        );
      }

      const created = await tx.checkin.create({
        data: {
          userId,
          clientId: input.clientId,
          mood: input.mood,
          energy: input.energy,
          stress: input.stress,
          localDate: dbDate,
          seq: 1,
          createdAt: input.now,
          updatedAt: input.now,
        },
        select: CHECKIN_SELECT,
      });

      return {
        created: true,
        checkin: toCheckinRow(created),
        todayCount: 1,
      };
    });

  try {
    return await attempt();
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      const existing = await findCheckinByClientId(userId, input.clientId);
      if (existing) {
        const todayCount = await prisma.checkin.count({
          where: { userId, localDate: dbDate },
        });
        return { created: false, checkin: existing, todayCount };
      }
      throw new AppError(
        409,
        'MAX_CHECKINS_PER_DAY',
        'Hari ini sudah mencapai batas 1 kali check-in.',
      );
    }
    throw err;
  }
}

export async function getLatestCheckinAndTodayCount(
  userId: string,
  todayLocalDateStr: string,
): Promise<{ latest: CheckinRow | null; todayCount: number }> {
  const [latest, todayCount] = await Promise.all([
    prisma.checkin.findFirst({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { seq: 'desc' }],
      select: CHECKIN_SELECT,
    }),
    prisma.checkin.count({
      where: {
        userId,
        localDate: toDbDate(todayLocalDateStr),
      },
    }),
  ]);

  return { latest: latest ? toCheckinRow(latest) : null, todayCount };
}

export async function listCheckinsByDateRange(
  userId: string,
  fromDateStr: string,
  toDateStr: string,
): Promise<CheckinRow[]> {
  const rows = await prisma.checkin.findMany({
    where: {
      userId,
      localDate: {
        gte: toDbDate(fromDateStr),
        lte: toDbDate(toDateStr),
      },
    },
    orderBy: [{ localDate: 'asc' }, { seq: 'asc' }, { createdAt: 'asc' }],
    select: CHECKIN_SELECT,
  });

  return rows.map(toCheckinRow);
}

export async function replaceCheckinTriggers(
  userId: string,
  checkinId: string,
  categories: readonly TriggerCategory[],
  otherContextEnc: string | null,
): Promise<TriggerCategory[] | null> {
  return prisma.$transaction(async (tx) => {
    const owned = await tx.checkin.findFirst({
      where: { id: checkinId, userId },
      select: { id: true },
    });

    if (!owned) {
      return null;
    }

    await tx.checkinTrigger.deleteMany({
      where: { checkinId },
    });

    await tx.checkinTrigger.createMany({
      data: categories.map((category) => ({
        checkinId,
        category,
      })),
    });

    await tx.checkin.update({
      where: { id: checkinId },
      data: { otherContextEnc },
    });

    return [...categories];
  });
}
