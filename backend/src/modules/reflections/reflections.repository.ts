import { prisma } from '../../db/prisma.js';
import { toDbDate } from '../../lib/dateUtils.js';
import type { ReflectionRow } from './reflections.types.js';

/**
 * Menyimpan atau memperbarui refleksi harian milik userId untuk tanggal lokal tertentu.
 */
export async function upsertReflection(
  userId: string,
  localDateStr: string,
  encrypted: { hardEnc: string | null; goodEnc: string | null },
): Promise<ReflectionRow> {
  const dbDate = toDbDate(localDateStr);

  return prisma.reflection.upsert({
    where: {
      userId_localDate: {
        userId,
        localDate: dbDate,
      },
    },
    create: {
      userId,
      localDate: dbDate,
      hardEnc: encrypted.hardEnc,
      goodEnc: encrypted.goodEnc,
    },
    update: {
      hardEnc: encrypted.hardEnc,
      goodEnc: encrypted.goodEnc,
    },
    select: {
      id: true,
      localDate: true,
      hardEnc: true,
      goodEnc: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}
