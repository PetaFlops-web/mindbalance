import { Prisma } from '@prisma/client';
import type { TriggerCategory } from '../../config/triggers.js';
import { prisma } from '../../db/prisma.js';
import type { InsightCheckinRow, InsightType } from '../../engines/insightStats.js';
import type { InsightSolutionItem } from '../../engines/solutionFallback.js';
import { toDbDate } from '../../lib/dateUtils.js';

export interface StoredInsightBatch {
  id: string;
  status: 'ready' | 'no_pattern';
  localDate: Date;
  checkinUpdatedAt: Date | null;
  createdAt: Date;
  solutions: InsightSolutionItem[];
  insights: Array<{
    id: string;
    type: InsightType;
    text: string;
    facts: Record<string, unknown>;
    position: number;
  }>;
}

function parseSolutionsJson(raw: Prisma.JsonValue): InsightSolutionItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const items: InsightSolutionItem[] = [];
  for (const entry of raw) {
    if (
      entry &&
      typeof entry === 'object' &&
      !Array.isArray(entry) &&
      typeof (entry as Record<string, unknown>).title === 'string' &&
      typeof (entry as Record<string, unknown>).action === 'string' &&
      typeof (entry as Record<string, unknown>).reason === 'string'
    ) {
      const rec = entry as Record<string, unknown>;
      items.push({
        title: String(rec.title),
        action: String(rec.action),
        reason: String(rec.reason),
        source: rec.source === 'ai' ? 'ai' : 'template',
      });
    }
  }
  return items;
}

const BATCH_SELECT = {
  id: true,
  status: true,
  localDate: true,
  checkinUpdatedAt: true,
  createdAt: true,
  solutions: true,
  insights: {
    orderBy: { position: 'asc' as const },
    select: {
      id: true,
      type: true,
      text: true,
      facts: true,
      position: true,
    },
  },
};

function mapBatch(row: {
  id: string;
  status: string;
  localDate: Date;
  checkinUpdatedAt: Date | null;
  createdAt: Date;
  solutions: Prisma.JsonValue;
  insights: Array<{
    id: string;
    type: string;
    text: string;
    facts: Prisma.JsonValue;
    position: number;
  }>;
}): StoredInsightBatch {
  return {
    id: row.id,
    status: row.status === 'ready' ? 'ready' : 'no_pattern',
    localDate: row.localDate,
    checkinUpdatedAt: row.checkinUpdatedAt,
    createdAt: row.createdAt,
    solutions: parseSolutionsJson(row.solutions),
    insights: row.insights.map((item) => ({
      id: item.id,
      type: item.type as InsightType,
      text: item.text,
      facts:
        item.facts && typeof item.facts === 'object' && !Array.isArray(item.facts)
          ? (item.facts as Record<string, unknown>)
          : {},
      position: item.position,
    })),
  };
}

/**
 * Mengambil batch insight harian milik `userId` jika sudah dibuat hari ini.
 */
export async function findInsightBatchByUserAndDate(
  userId: string,
  localDateStr: string,
): Promise<StoredInsightBatch | null> {
  const row = await prisma.insightBatch.findUnique({
    where: {
      userId_localDate: {
        userId,
        localDate: toDbDate(localDateStr),
      },
    },
    select: BATCH_SELECT,
  });

  return row ? mapBatch(row) : null;
}

/**
 * Mengambil informasi check-in hari ini & check-in paling akhir untuk deteksi regenerasi dan fallback.
 */
export async function findLatestAndTodayCheckinMeta(
  userId: string,
  todayLocalDateStr: string,
): Promise<{
  todayUpdatedAt: Date | null;
  latest: {
    mood: number;
    energy: number;
    stress: number;
    triggers: TriggerCategory[];
  } | null;
}> {
  const [today, latest] = await Promise.all([
    prisma.checkin.findUnique({
      where: {
        userId_localDate: { userId, localDate: toDbDate(todayLocalDateStr) },
      },
      select: { updatedAt: true },
    }),
    prisma.checkin.findFirst({
      where: { userId },
      orderBy: [{ localDate: 'desc' }, { updatedAt: 'desc' }],
      select: {
        mood: true,
        energy: true,
        stress: true,
        triggers: {
          orderBy: { category: 'asc' },
          select: { category: true },
        },
      },
    }),
  ]);

  return {
    todayUpdatedAt: today?.updatedAt ?? null,
    latest: latest
      ? {
          mood: latest.mood,
          energy: latest.energy,
          stress: latest.stress,
          triggers: latest.triggers.map((t) => t.category as TriggerCategory),
        }
      : null,
  };
}

/**
 * Menghitung jumlah hari kalender lokal berbeda yang memiliki check-in untuk `userId`.
 */
export async function countDistinctCheckinDaysByUser(userId: string): Promise<number> {
  return prisma.checkin.count({
    where: { userId },
  });
}

export interface InsightCheckinSourceRow extends InsightCheckinRow {
  otherContextEnc: string | null;
}

export interface InsightSourcesWindow {
  checkins: InsightCheckinSourceRow[];
  reflections: Array<{
    localDate: string;
    hardEnc: string | null;
    goodEnc: string | null;
  }>;
  copingRatings: Array<{
    suggestionKey: string;
    moodBefore: number;
    moodAfter: number;
  }>;
}

export interface FindInsightSourcesOptions {
  includeReflections?: boolean;
}

/**
 * Mengambil seluruh sumber fakta (check-in 28d + otherContextEnc, refleksi 7d terenkripsi bila
 * `includeReflections` true, dan rating coping 28d) milik `userId`.
 */
export async function findInsightSourcesWindowByUser(
  userId: string,
  startDate28Str: string,
  reflectionStart7Str: string,
  endDateStr: string,
  options: FindInsightSourcesOptions = {},
): Promise<InsightSourcesWindow> {
  const includeReflections = options.includeReflections === true;
  const [checkinRows, reflectionRows, copingRows] = await Promise.all([
    prisma.checkin.findMany({
      where: {
        userId,
        localDate: {
          gte: toDbDate(startDate28Str),
          lte: toDbDate(endDateStr),
        },
      },
      orderBy: [{ localDate: 'asc' }, { seq: 'asc' }],
      select: {
        localDate: true,
        mood: true,
        energy: true,
        stress: true,
        otherContextEnc: true,
        triggers: {
          orderBy: { category: 'asc' },
          select: { category: true },
        },
      },
    }),
    includeReflections
      ? prisma.reflection.findMany({
          where: {
            userId,
            localDate: {
              gte: toDbDate(reflectionStart7Str),
              lte: toDbDate(endDateStr),
            },
          },
          orderBy: { localDate: 'asc' },
          select: {
            localDate: true,
            hardEnc: true,
            goodEnc: true,
          },
        })
      : Promise.resolve([]),
    prisma.copingRating.findMany({
      where: {
        userId,
        localDate: {
          gte: toDbDate(startDate28Str),
          lte: toDbDate(endDateStr),
        },
      },
      orderBy: { createdAt: 'asc' },
      select: {
        suggestionKey: true,
        moodBefore: true,
        moodAfter: true,
      },
    }),
  ]);

  return {
    checkins: checkinRows.map((row) => ({
      localDate: row.localDate.toISOString().slice(0, 10),
      mood: row.mood,
      energy: row.energy,
      stress: row.stress,
      otherContextEnc: row.otherContextEnc,
      triggers: row.triggers.map((t) => t.category),
    })),
    reflections: reflectionRows.map((row) => ({
      localDate: row.localDate.toISOString().slice(0, 10),
      hardEnc: row.hardEnc,
      goodEnc: row.goodEnc,
    })),
    copingRatings: copingRows,
  };
}

export interface CreateInsightInputItem {
  type: InsightType;
  text: string;
  facts: Record<string, unknown>;
  position: number;
}

/**
 * Menyimpan atau memperbarui batch insight + solusi hari ini secara atomik
 * (mendukung regenerasi saat check-in hari ini diperbarui).
 */
export async function saveInsightBatchForDay(
  userId: string,
  localDateStr: string,
  status: 'ready' | 'no_pattern',
  items: readonly CreateInsightInputItem[],
  solutions: readonly InsightSolutionItem[],
  checkinUpdatedAt: Date | null,
): Promise<StoredInsightBatch> {
  const dbDate = toDbDate(localDateStr);
  const solutionsJson = solutions as unknown as Prisma.InputJsonValue;

  const runUpsert = async () =>
    prisma.$transaction(async (tx) => {
      const existing = await tx.insightBatch.findUnique({
        where: { userId_localDate: { userId, localDate: dbDate } },
        select: { id: true },
      });

      if (existing) {
        await tx.insightBatch.update({
          where: { id: existing.id },
          data: {
            status,
            solutions: solutionsJson,
            checkinUpdatedAt,
          },
        });
        await tx.insight.deleteMany({
          where: { batchId: existing.id },
        });
        if (items.length > 0) {
          await tx.insight.createMany({
            data: items.map((item) => ({
              userId,
              batchId: existing.id,
              type: item.type,
              text: item.text,
              facts: item.facts as Prisma.InputJsonValue,
              position: item.position,
            })),
          });
        }
        const updated = await tx.insightBatch.findUniqueOrThrow({
          where: { id: existing.id },
          select: BATCH_SELECT,
        });
        return mapBatch(updated);
      }

      const created = await tx.insightBatch.create({
        data: {
          userId,
          localDate: dbDate,
          status,
          solutions: solutionsJson,
          checkinUpdatedAt,
          insights: {
            create: items.map((item) => ({
              userId,
              type: item.type,
              text: item.text,
              facts: item.facts as Prisma.InputJsonValue,
              position: item.position,
            })),
          },
        },
        select: BATCH_SELECT,
      });
      return mapBatch(created);
    });

  try {
    return await runUpsert();
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const existing = await findInsightBatchByUserAndDate(userId, localDateStr);
      if (existing) {
        return existing;
      }
    }
    throw err;
  }
}

/**
 * Mengambil satu insight milik `userId` berdasar `insightId` (mencegah IDOR).
 */
export async function findInsightByIdForUser(userId: string, insightId: string) {
  return prisma.insight.findFirst({
    where: {
      id: insightId,
      userId,
    },
    select: {
      id: true,
      type: true,
      text: true,
      facts: true,
    },
  });
}
