import { env } from '../../config/env.js';
import {
  MAX_DAILY_REMINDER_ATTEMPTS,
  isEligibleForDailyCheckinReminder,
  localDateAndHour,
} from '../../engines/reminderEligibility.js';
import type { Mailer } from '../../lib/mailer.js';
import { logger } from '../../middleware/logger.js';
import {
  DAILY_CHECKIN_REMINDER_KIND,
  type DailyReminderCandidateRow,
  claimNotificationAttempt,
  hasCheckinOnLocalDate,
  listDailyReminderCandidates,
  markNotificationFailed,
  markNotificationSent,
} from './notifications.repository.js';
import { buildDailyCheckinReminderEmail } from './templates/dailyCheckinReminder.js';

const REMINDER_CONCURRENCY = 5;

export interface ProcessRemindersOptions {
  mailer: Mailer;
  now?: Date;
  frontendOrigin?: string;
  policyVersion?: string;
}

export interface ProcessRemindersResult {
  skipped: boolean;
  reason?: 'SMTP_NOT_CONFIGURED';
  checked: number;
  sent: number;
  failed: number;
}

function resolveSafeErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') {
    return err.code.slice(0, 64);
  }
  return 'SMTP_SEND_ERROR';
}

async function processSingleCandidate(input: {
  candidate: DailyReminderCandidateRow;
  mailer: Mailer;
  now: Date;
  frontendOrigin: string;
  policyVersion: string;
}): Promise<'sent' | 'failed' | 'skipped'> {
  const { candidate, mailer, now, frontendOrigin, policyVersion } = input;
  const { localDate, hour } = localDateAndHour(now, candidate.timezone);

  const preEligible = isEligibleForDailyCheckinReminder({
    isSample: candidate.isSample,
    consentOk: candidate.consentVersion === policyVersion,
    emailReminderEnabled: candidate.emailReminderEnabled,
    emailReminderHour: candidate.emailReminderHour,
    localHour: hour,
    hasCheckinToday: false,
    existingNotification: null,
    maxAttempts: MAX_DAILY_REMINDER_ATTEMPTS,
  });
  if (!preEligible) {
    return 'skipped';
  }

  const hasCheckinToday = await hasCheckinOnLocalDate(candidate.userId, localDate);
  if (hasCheckinToday) {
    return 'skipped';
  }

  const claim = await claimNotificationAttempt(
    candidate.userId,
    DAILY_CHECKIN_REMINDER_KIND,
    localDate,
    MAX_DAILY_REMINDER_ATTEMPTS,
    now,
  );
  if (!claim.claimed) {
    return 'skipped';
  }

  try {
    const mail = buildDailyCheckinReminderEmail(candidate.email, frontendOrigin);
    const info = await mailer.sendMail(mail);
    await markNotificationSent(claim.notificationId, info.messageId, new Date());
    return 'sent';
  } catch (err) {
    const errorCode = resolveSafeErrorCode(err);
    await markNotificationFailed(claim.notificationId, errorCode);
    logger.warn(
      { userId: candidate.userId, localDate, errorCode },
      'Gagal mengirim email pengingat check-in',
    );
    return 'failed';
  }
}

/**
 * Memproses pengiriman pengingat check-in harian ke pengguna yang opt-in dan belum check-in hari ini.
 */
export async function processDailyCheckinReminders(
  options: ProcessRemindersOptions,
): Promise<ProcessRemindersResult> {
  const { mailer } = options;
  if (!mailer.isConfigured()) {
    return {
      skipped: true,
      reason: 'SMTP_NOT_CONFIGURED',
      checked: 0,
      sent: 0,
      failed: 0,
    };
  }

  const now = options.now ?? new Date();
  const frontendOrigin = options.frontendOrigin ?? env.FRONTEND_ORIGIN;
  const policyVersion = options.policyVersion ?? env.POLICY_VERSION;
  const candidates = await listDailyReminderCandidates(policyVersion);

  let sent = 0;
  let failed = 0;

  for (let i = 0; i < candidates.length; i += REMINDER_CONCURRENCY) {
    const batch = candidates.slice(i, i + REMINDER_CONCURRENCY);
    const outcomes = await Promise.all(
      batch.map((candidate) =>
        processSingleCandidate({
          candidate,
          mailer,
          now,
          frontendOrigin,
          policyVersion,
        }),
      ),
    );
    for (const outcome of outcomes) {
      if (outcome === 'sent') {
        sent += 1;
      } else if (outcome === 'failed') {
        failed += 1;
      }
    }
  }

  return {
    skipped: false,
    checked: candidates.length,
    sent,
    failed,
  };
}
