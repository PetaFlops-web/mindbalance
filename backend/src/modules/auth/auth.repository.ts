import { prisma } from '../../db/prisma.js';

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      password: true,
      isSample: true,
      adultConfirmedAt: true,
    },
  });
}

export async function createUserWithSession(input: {
  email: string;
  password: string;
  adultConfirmedAt: Date;
  tokenHash: string;
  expiresAt: Date;
}) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email,
        password: input.password,
        adultConfirmedAt: input.adultConfirmedAt,
        settings: {
          create: {},
        },
      },
      select: {
        id: true,
        email: true,
        isSample: true,
        adultConfirmedAt: true,
        createdAt: true,
      },
    });

    const session = await tx.session.create({
      data: {
        userId: user.id,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      },
      select: {
        id: true,
        expiresAt: true,
      },
    });

    return { user, session };
  });
}

export async function createSessionForUser(
  userId: string,
  tokenHash: string,
  expiresAt: Date,
) {
  return prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
    select: {
      id: true,
      lastSeenAt: true,
      expiresAt: true,
    },
  });
}

export async function findActiveSessionByTokenHash(tokenHash: string, now: Date) {
  return prisma.session.findFirst({
    where: {
      tokenHash,
      expiresAt: { gt: now },
    },
    select: {
      id: true,
      lastSeenAt: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          email: true,
          isSample: true,
          settings: {
            select: {
              timezone: true,
              consentVersion: true,
              consentAt: true,
              aiReflectionConsent: true,
              baselineAssessmentId: true,
              onboardingDoneAt: true,
              followupSkippedAt: true,
            },
          },
        },
      },
    },
  });
}

export async function extendSession(
  userId: string,
  sessionId: string,
  lastSeenAt: Date,
  expiresAt: Date,
): Promise<void> {
  await prisma.session.updateMany({
    where: {
      id: sessionId,
      userId,
    },
    data: {
      lastSeenAt,
      expiresAt,
    },
  });
}

export async function deleteSessionById(userId: string, sessionId: string): Promise<void> {
  await prisma.session.deleteMany({
    where: {
      id: sessionId,
      userId,
    },
  });
}

export async function deleteExpiredSessions(now = new Date()): Promise<number> {
  const result = await prisma.session.deleteMany({
    where: {
      expiresAt: { lte: now },
    },
  });
  return result.count;
}
