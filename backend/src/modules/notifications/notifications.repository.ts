import { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { MAX_DAILY_REMINDER_ATTEMPTS } from '../../engines/reminderEligibility.js';
import { toDbDate } from '../../lib/dateUtils.js';

export const DAILY_CHECKIN_REMINDER_KIND = 'daily_checkin_reminder';
const STALE_PENDING_MS = 5 * 60 * 1000;

export interface DailyReminderCandidateRow {
  userId: string;
  email: string;
  isSample: boolean;
  timezone: string;
  consentVersion: string | null;
  emailReminderEnabled: boolean;
  emailReminderHour: number;
}

export async function listDailyReminderCandidates(
  activePolicyVersion: string,
): Promise<DailyReminderCandidateRow[]> {
  const rows = await prisma.user.findMany({
    where: {
      isSample: false,
      settings: {
        is: {
          emailReminderEnabled: true,
          consentVersion: activePolicyVersion,
        },
      },
    },
    select: {
      id: true,
      email: true,
      isSample: true,
      settings: {
        select: {
          timezone: true,
          consentVersion: true,
          emailReminderEnabled: true,
          emailReminderHour: true,
        },
      },
    },
  });

  return rows
    .filter((row) => row.settings !== null)
    .map((row) => ({
      userId: row.id,
      email: row.email,
      isSample: row.isSample,
      timezone: row.settings!.timezone,
      consentVersion: row.settings!.consentVersion,
      emailReminderEnabled: row.settings!.emailReminderEnabled,
      emailReminderHour: row.settings!.emailReminderHour,
    }));
}

export async function hasCheckinOnLocalDate(
  userId: string,
  localDateStr: string,
): Promise<boolean> {
  const row = await prisma.checkin.findUnique({
    where: {
      userId_localDate: {
        userId,
        localDate: toDbDate(localDateStr),
      },
    },
    select: { id: true },
  });
  return row !== null;
}

export async function findNotificationForDate(
  userId: string,
  kind: string,
  localDateStr: string,
): Promise<{ status: string; attemptCount: number } | null> {
  return prisma.emailNotification.findUnique({
    where: {
      userId_kind_localDate: {
        userId,
        kind,
        localDate: toDbDate(localDateStr),
      },
    },
    select: {
      status: true,
      attemptCount: true,
    },
  });
}

export async function claimNotificationAttempt(
  userId: string,
  kind: string,
  localDateStr: string,
  maxAttempts = MAX_DAILY_REMINDER_ATTEMPTS,
  now = new Date(),
): Promise<{ claimed: true; notificationId: string } | { claimed: false }> {
  const dbDate = toDbDate(localDateStr);
  const staleBefore = new Date(now.getTime() - STALE_PENDING_MS);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.emailNotification.findUnique({
        where: {
          userId_kind_localDate: {
            userId,
            kind,
            localDate: dbDate,
          },
        },
        select: {
          id: true,
          status: true,
          attemptCount: true,
          updatedAt: true,
        },
      });

      if (!existing) {
        const created = await tx.emailNotification.create({
          data: {
            userId,
            kind,
            localDate: dbDate,
            status: 'pending',
            attemptCount: 1,
          },
          select: { id: true },
        });
        return { claimed: true as const, notificationId: created.id };
      }

      if (existing.attemptCount >= maxAttempts) {
        return { claimed: false as const };
      }

      const isRetryableFailed = existing.status === 'failed';
      const isStalePending =
        existing.status === 'pending' && existing.updatedAt.getTime() <= staleBefore.getTime();

      if (!isRetryableFailed && !isStalePending) {
        return { claimed: false as const };
      }

      const updated = await tx.emailNotification.updateMany({
        where: {
          id: existing.id,
          attemptCount: { lt: maxAttempts },
          ...(isRetryableFailed
            ? { status: 'failed' }
            : { status: 'pending', updatedAt: { lte: staleBefore } }),
        },
        data: {
          status: 'pending',
          attemptCount: { increment: 1 },
          errorCode: null,
        },
      });

      if (updated.count !== 1) {
        return { claimed: false as const };
      }

      return { claimed: true as const, notificationId: existing.id };
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      return { claimed: false };
    }
    throw err;
  }
}

export async function markNotificationSent(
  notificationId: string,
  messageId: string,
  sentAt: Date,
): Promise<void> {
  await prisma.emailNotification.update({
    where: { id: notificationId },
    data: {
      status: 'sent',
      messageId: messageId.slice(0, 255),
      errorCode: null,
      sentAt,
    },
  });
}

export async function markNotificationFailed(
  notificationId: string,
  errorCode: string,
): Promise<void> {
  await prisma.emailNotification.update({
    where: { id: notificationId },
    data: {
      status: 'failed',
      errorCode: errorCode.slice(0, 100),
    },
  });
}
