import { env } from '../../config/env.js';
import { localDate } from '../../engines/localDate.js';
import { isReassessmentDue } from '../../engines/who5.js';
import { decryptField } from '../../lib/crypto.js';
import { AppError } from '../../lib/httpResponse.js';
import { verifyPassword } from '../../lib/password.js';
import {
  deleteUserCascade,
  exportUserData,
  getMeProfile,
  getUserPasswordForDelete,
  markOnboardingComplete,
  recordConsent,
  updateSettings,
} from './me.repository.js';
import type { ConsentInput, UpdateSettingsInput } from './me.schema.js';

export interface MeProfileView {
  id: string;
  email: string;
  isSample: boolean;
  adultConfirmedAt: string | null;
  timezone: string;
  policyVersion: string | null;
  activePolicyVersion: string;
  consentAt: string | null;
  consentOk: boolean;
  aiReflectionConsent: boolean;
  emailReminderEnabled: boolean;
  emailReminderHour: number;
  baselineDone: boolean;
  onboardingDone: boolean;
  lastActiveLocalDate: string | null;
  reassessment: {
    due: boolean;
  };
}

function maxLocalDate(dates: readonly (Date | undefined)[]): string | null {
  let best: string | null = null;
  for (const date of dates) {
    if (!date) {
      continue;
    }
    const iso = date.toISOString().slice(0, 10);
    if (best === null || iso > best) {
      best = iso;
    }
  }
  return best;
}

export async function getProfile(userId: string): Promise<MeProfileView> {
  const user = await getMeProfile(userId);
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  }

  const settings = user.settings;
  const timezone = settings?.timezone ?? env.DEFAULT_TIMEZONE;
  const consentVersion = settings?.consentVersion ?? null;
  const baselineAssessment = user.assessments.find((a) => a.kind === 'baseline') ?? null;
  const hasFollowup = user.assessments.some((a) => a.kind === 'followup');
  const latestAssessmentDate = user.assessments.at(-1)?.localDate;

  const lastActiveLocalDate = maxLocalDate([
    user.checkins[0]?.localDate,
    user.copingRatings[0]?.localDate,
    user.reflections[0]?.localDate,
    latestAssessmentDate,
  ]);
  const todayLocalDate = localDate(new Date(), timezone);
  const due = isReassessmentDue({
    baselineLocalDate: baselineAssessment
      ? baselineAssessment.localDate.toISOString().slice(0, 10)
      : null,
    hasFollowup,
    followupSkippedAt: settings?.followupSkippedAt ?? null,
    todayLocalDate,
  });

  return {
    id: user.id,
    email: user.email,
    isSample: user.isSample,
    adultConfirmedAt: user.adultConfirmedAt ? user.adultConfirmedAt.toISOString() : null,
    timezone,
    policyVersion: consentVersion,
    activePolicyVersion: env.POLICY_VERSION,
    consentAt: settings?.consentAt ? settings.consentAt.toISOString() : null,
    consentOk: consentVersion === env.POLICY_VERSION,
    aiReflectionConsent: settings?.aiReflectionConsent ?? false,
    emailReminderEnabled: settings?.emailReminderEnabled ?? false,
    emailReminderHour: settings?.emailReminderHour ?? 19,
    baselineDone: Boolean(settings?.baselineAssessmentId),
    onboardingDone: Boolean(settings?.onboardingDoneAt),
    lastActiveLocalDate,
    reassessment: {
      due,
    },
  };
}

export async function submitConsent(
  userId: string,
  input: ConsentInput,
): Promise<MeProfileView> {
  if (input.policyVersion !== env.POLICY_VERSION) {
    throw new AppError(
      409,
      'POLICY_VERSION_MISMATCH',
      'Versi kebijakan privasi telah diperbarui. Silakan muat ulang halaman sebelum menyetujui.',
    );
  }

  const updated = await recordConsent(userId, {
    policyVersion: input.policyVersion,
    aiReflectionConsent: input.aiReflectionConsent,
    acceptedAt: new Date(),
  });

  if (updated.count === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Pengaturan pengguna tidak ditemukan.');
  }

  return getProfile(userId);
}

export async function updateUserSettings(
  userId: string,
  input: UpdateSettingsInput,
): Promise<MeProfileView> {
  const updated = await updateSettings(userId, input);

  if (updated.count === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Pengaturan pengguna tidak ditemukan.');
  }

  return getProfile(userId);
}

export async function completeOnboarding(userId: string): Promise<MeProfileView> {
  await markOnboardingComplete(userId, new Date());
  return getProfile(userId);
}

export async function buildUserExport(userId: string) {
  const exported = await exportUserData(userId);
  if (!exported) {
    throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  }

  return {
    schemaVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    user: {
      id: exported.id,
      email: exported.email,
      isSample: exported.isSample,
      adultConfirmedAt: exported.adultConfirmedAt?.toISOString() ?? null,
      createdAt: exported.createdAt.toISOString(),
    },
    settings: exported.settings
      ? {
          timezone: exported.settings.timezone,
          consentVersion: exported.settings.consentVersion,
          consentAt: exported.settings.consentAt?.toISOString() ?? null,
          aiReflectionConsent: exported.settings.aiReflectionConsent,
          emailReminderEnabled: exported.settings.emailReminderEnabled,
          emailReminderHour: exported.settings.emailReminderHour,
          baselineAssessmentId: exported.settings.baselineAssessmentId,
          onboardingDoneAt: exported.settings.onboardingDoneAt?.toISOString() ?? null,
          followupSkippedAt: exported.settings.followupSkippedAt?.toISOString() ?? null,
        }
      : null,
    consents: exported.consents.map((item) => ({
      id: item.id,
      policyVersion: item.policyVersion,
      acceptedAt: item.acceptedAt.toISOString(),
      aiReflectionConsent: item.aiReflectionConsent,
    })),
    checkins: exported.checkins.map((item) => ({
      id: item.id,
      clientId: item.clientId,
      mood: item.mood,
      energy: item.energy,
      stress: item.stress,
      localDate: item.localDate.toISOString().slice(0, 10),
      seq: item.seq,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
      triggers: item.triggers.map((t) => t.category),
      otherContext: item.otherContextEnc !== null ? decryptField(item.otherContextEnc) : null,
    })),
    copingRatings: exported.copingRatings.map((item) => ({
      id: item.id,
      suggestionKey: item.suggestionKey,
      checkinId: item.checkinId,
      moodBefore: item.moodBefore,
      moodAfter: item.moodAfter,
      delta: item.moodAfter - item.moodBefore,
      note: item.noteEnc !== null ? decryptField(item.noteEnc) : null,
      localDate: item.localDate.toISOString().slice(0, 10),
      createdAt: item.createdAt.toISOString(),
    })),
    safetyEvents: exported.safetyEvents.map((item) => ({
      id: item.id,
      reason: item.reason,
      localDate: item.localDate.toISOString().slice(0, 10),
      createdAt: item.createdAt.toISOString(),
    })),
    reflections: exported.reflections.map((item) => ({
      id: item.id,
      localDate: item.localDate.toISOString().slice(0, 10),
      hard: item.hardEnc !== null ? decryptField(item.hardEnc) : null,
      good: item.goodEnc !== null ? decryptField(item.goodEnc) : null,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    })),
    assessments: exported.assessments.map((item) => ({
      id: item.id,
      instrument: item.instrument,
      instrumentVersion: item.instrumentVersion,
      kind: item.kind,
      answers: item.answers,
      rawScore: item.rawScore,
      scorePct: item.scorePct,
      takenAt: item.takenAt.toISOString(),
      localDate: item.localDate.toISOString().slice(0, 10),
    })),
    insightBatches: exported.insightBatches.map((batch) => ({
      id: batch.id,
      localDate: batch.localDate.toISOString().slice(0, 10),
      status: batch.status,
      solutions: batch.solutions,
      createdAt: batch.createdAt.toISOString(),
      insights: batch.insights.map((ins) => ({
        id: ins.id,
        type: ins.type,
        text: ins.text,
        facts: ins.facts,
        position: ins.position,
      })),
    })),
    aiUsage: exported.aiUsage.map((usage) => ({
      localDate: usage.localDate.toISOString().slice(0, 10),
      count: usage.count,
    })),
    emailNotifications: exported.emailNotifications.map((item) => ({
      id: item.id,
      kind: item.kind,
      localDate: item.localDate.toISOString().slice(0, 10),
      status: item.status,
      attemptCount: item.attemptCount,
      sentAt: item.sentAt.toISOString(),
    })),
  };
}

export async function deleteAccount(userId: string, password: string): Promise<void> {
  const user = await getUserPasswordForDelete(userId);
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  }

  const valid = await verifyPassword(user.password, password);
  if (!valid) {
    throw new AppError(403, 'INVALID_PASSWORD', 'Kata sandi yang dimasukkan tidak cocok.');
  }

  const deletedCount = await deleteUserCascade(userId);
  if (deletedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  }
}
