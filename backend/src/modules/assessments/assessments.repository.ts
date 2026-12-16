import { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { toDbDate } from '../../lib/dateUtils.js';
import { AppError } from '../../lib/httpResponse.js';
import type { AssessmentKind, AssessmentRow } from './assessments.types.js';

const ASSESSMENT_SELECT = {
  id: true,
  instrument: true,
  instrumentVersion: true,
  kind: true,
  answers: true,
  rawScore: true,
  scorePct: true,
  takenAt: true,
  localDate: true,
};

function toAssessmentRow(row: {
  id: string;
  instrument: string;
  instrumentVersion: string;
  kind: string;
  answers: number[];
  rawScore: number;
  scorePct: number;
  takenAt: Date;
  localDate: Date;
}): AssessmentRow {
  return {
    id: row.id,
    instrument: row.instrument,
    instrumentVersion: row.instrumentVersion,
    kind: row.kind as AssessmentKind,
    answers: row.answers,
    rawScore: row.rawScore,
    scorePct: row.scorePct,
    takenAt: row.takenAt,
    localDate: row.localDate,
  };
}

export async function listUserAssessments(userId: string): Promise<AssessmentRow[]> {
  const rows = await prisma.assessment.findMany({
    where: { userId },
    orderBy: [{ takenAt: 'asc' }, { id: 'asc' }],
    select: ASSESSMENT_SELECT,
  });
  return rows.map(toAssessmentRow);
}

export async function createAssessmentTransaction(
  userId: string,
  input: {
    instrument: string;
    expectedActiveVersion: string;
    requestedVersion: string;
    kind: AssessmentKind;
    answers: number[];
    rawScore: number;
    scorePct: number;
    localDateStr: string;
    now: Date;
  },
): Promise<AssessmentRow> {
  const dbDate = toDbDate(input.localDateStr);

  try {
    return await prisma.$transaction(async (tx) => {
      const existingBaseline = await tx.assessment.findFirst({
        where: { userId, kind: 'baseline' },
        select: { id: true, instrumentVersion: true },
      });

      if (input.kind === 'baseline') {
        if (existingBaseline) {
          throw new AppError(
            409,
            'BASELINE_ALREADY_EXISTS',
            'Pengukuran awal sudah pernah diisi.',
          );
        }
        if (input.requestedVersion !== input.expectedActiveVersion) {
          throw new AppError(
            409,
            'INSTRUMENT_VERSION_MISMATCH',
            'Versi kuesioner tidak sesuai dengan katalog aktif.',
          );
        }
      } else {
        if (!existingBaseline) {
          throw new AppError(
            409,
            'BASELINE_REQUIRED',
            'Pengukuran awal belum diisi sebelum pengukuran ulang.',
          );
        }
        if (input.requestedVersion !== existingBaseline.instrumentVersion) {
          throw new AppError(
            409,
            'INSTRUMENT_VERSION_MISMATCH',
            'Pengukuran ulang harus memakai versi kuesioner yang sama dengan pengukuran awal.',
          );
        }
      }

      const created = await tx.assessment.create({
        data: {
          userId,
          instrument: input.instrument,
          instrumentVersion: input.requestedVersion,
          kind: input.kind,
          answers: input.answers,
          rawScore: input.rawScore,
          scorePct: input.scorePct,
          takenAt: input.now,
          localDate: dbDate,
        },
        select: ASSESSMENT_SELECT,
      });

      if (input.kind === 'baseline') {
        await tx.userSetting.updateMany({
          where: { userId },
          data: { baselineAssessmentId: created.id },
        });
      }

      return toAssessmentRow(created);
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002' &&
      input.kind === 'baseline'
    ) {
      throw new AppError(
        409,
        'BASELINE_ALREADY_EXISTS',
        'Pengukuran awal sudah pernah diisi.',
      );
    }
    throw err;
  }
}

export async function skipFollowupPrompt(userId: string, now: Date): Promise<Date> {
  const existing = await prisma.userSetting.findUnique({
    where: { userId },
    select: { followupSkippedAt: true },
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Pengaturan pengguna tidak ditemukan.');
  }

  if (existing.followupSkippedAt) {
    return existing.followupSkippedAt;
  }

  await prisma.userSetting.update({
    where: { userId },
    data: { followupSkippedAt: now },
  });

  return now;
}
