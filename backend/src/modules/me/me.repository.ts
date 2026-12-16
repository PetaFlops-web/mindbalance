import { prisma } from '../../db/prisma.js';

export async function getMeProfile(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      isSample: true,
      adultConfirmedAt: true,
      createdAt: true,
      settings: {
        select: {
          timezone: true,
          consentVersion: true,
          consentAt: true,
          aiReflectionConsent: true,
          emailReminderEnabled: true,
          emailReminderHour: true,
          baselineAssessmentId: true,
          onboardingDoneAt: true,
          followupSkippedAt: true,
        },
      },
      checkins: {
        orderBy: { localDate: 'desc' },
        take: 1,
        select: { localDate: true },
      },
      copingRatings: {
        orderBy: { localDate: 'desc' },
        take: 1,
        select: { localDate: true },
      },
      reflections: {
        orderBy: { localDate: 'desc' },
        take: 1,
        select: { localDate: true },
      },
      assessments: {
        orderBy: { takenAt: 'asc' },
        select: {
          kind: true,
          localDate: true,
        },
      },
    },
  });
}

export async function getUserPasswordForDelete(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      password: true,
    },
  });
}

export async function recordConsent(
  userId: string,
  input: {
    policyVersion: string;
    aiReflectionConsent: boolean;
    acceptedAt: Date;
  },
) {
  return prisma.$transaction(async (tx) => {
    await tx.consent.create({
      data: {
        userId,
        policyVersion: input.policyVersion,
        aiReflectionConsent: input.aiReflectionConsent,
        acceptedAt: input.acceptedAt,
      },
    });

    return tx.userSetting.updateMany({
      where: { userId },
      data: {
        consentVersion: input.policyVersion,
        consentAt: input.acceptedAt,
        aiReflectionConsent: input.aiReflectionConsent,
      },
    });
  });
}

export async function updateSettings(
  userId: string,
  input: {
    aiReflectionConsent?: boolean;
    emailReminderEnabled?: boolean;
    emailReminderHour?: number;
  },
) {
  const data: {
    aiReflectionConsent?: boolean;
    emailReminderEnabled?: boolean;
    emailReminderHour?: number;
  } = {};
  if (input.aiReflectionConsent !== undefined) {
    data.aiReflectionConsent = input.aiReflectionConsent;
  }
  if (input.emailReminderEnabled !== undefined) {
    data.emailReminderEnabled = input.emailReminderEnabled;
  }
  if (input.emailReminderHour !== undefined) {
    data.emailReminderHour = input.emailReminderHour;
  }

  return prisma.userSetting.updateMany({
    where: { userId },
    data,
  });
}

export async function markOnboardingComplete(userId: string, completedAt: Date) {
  return prisma.userSetting.updateMany({
    where: {
      userId,
      onboardingDoneAt: null,
    },
    data: {
      onboardingDoneAt: completedAt,
    },
  });
}

export async function exportUserData(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      isSample: true,
      adultConfirmedAt: true,
      createdAt: true,
      settings: {
        select: {
          timezone: true,
          consentVersion: true,
          consentAt: true,
          aiReflectionConsent: true,
          emailReminderEnabled: true,
          emailReminderHour: true,
          baselineAssessmentId: true,
          onboardingDoneAt: true,
          followupSkippedAt: true,
        },
      },
      consents: {
        orderBy: { acceptedAt: 'asc' },
        select: {
          id: true,
          policyVersion: true,
          acceptedAt: true,
          aiReflectionConsent: true,
        },
      },
      checkins: {
        orderBy: [{ createdAt: 'asc' }, { seq: 'asc' }],
        select: {
          id: true,
          clientId: true,
          mood: true,
          energy: true,
          stress: true,
          localDate: true,
          seq: true,
          otherContextEnc: true,
          createdAt: true,
          updatedAt: true,
          triggers: {
            orderBy: { category: 'asc' },
            select: { category: true },
          },
        },
      },
      copingRatings: {
        orderBy: [{ localDate: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          suggestionKey: true,
          checkinId: true,
          moodBefore: true,
          moodAfter: true,
          noteEnc: true,
          localDate: true,
          createdAt: true,
        },
      },
      safetyEvents: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          reason: true,
          localDate: true,
          createdAt: true,
        },
      },
      reflections: {
        orderBy: { localDate: 'asc' },
        select: {
          id: true,
          localDate: true,
          hardEnc: true,
          goodEnc: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      assessments: {
        orderBy: [{ takenAt: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          instrument: true,
          instrumentVersion: true,
          kind: true,
          answers: true,
          rawScore: true,
          scorePct: true,
          takenAt: true,
          localDate: true,
        },
      },
      insightBatches: {
        orderBy: [{ localDate: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          localDate: true,
          status: true,
          solutions: true,
          createdAt: true,
          insights: {
            orderBy: { position: 'asc' },
            select: {
              id: true,
              type: true,
              text: true,
              facts: true,
              position: true,
            },
          },
        },
      },
      aiUsage: {
        orderBy: { localDate: 'asc' },
        select: {
          localDate: true,
          count: true,
        },
      },
      emailNotifications: {
        orderBy: [{ localDate: 'asc' }, { sentAt: 'asc' }],
        select: {
          id: true,
          kind: true,
          localDate: true,
          status: true,
          attemptCount: true,
          sentAt: true,
        },
      },
    },
  });
}

export async function deleteUserCascade(userId: string): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const result = await tx.user.deleteMany({
      where: { id: userId },
    });
    return result.count;
  });
}
