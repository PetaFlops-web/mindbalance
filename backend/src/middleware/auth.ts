import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { sha256Hex } from '../lib/crypto.js';
import { AppError } from '../lib/httpResponse.js';
import {
  extendSession,
  findActiveSessionByTokenHash,
} from '../modules/auth/auth.repository.js';

export const SESSION_COOKIE_NAME = 'mb_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_EXTEND_THRESHOLD_MS = 15 * 60 * 1000;

export function setSessionCookie(res: Response, rawToken: string, expiresAt: Date): void {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];

  if (typeof rawToken !== 'string' || rawToken.length === 0) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.'));
    return;
  }

  const now = new Date();
  const tokenHash = sha256Hex(rawToken);
  const session = await findActiveSessionByTokenHash(tokenHash, now);
  
  if (!session) {
    clearSessionCookie(res);
    next(
      new AppError(
        401,
        'UNAUTHENTICATED',
        'Sesi tidak valid atau sudah berakhir. Silakan masuk kembali.',
      ),
    );
    return;
  }

  if (now.getTime() - session.lastSeenAt.getTime() >= SESSION_EXTEND_THRESHOLD_MS) {
    const nextExpiresAt = new Date(now.getTime() + SESSION_TTL_MS);
    await extendSession(session.user.id, session.id, now, nextExpiresAt);
    setSessionCookie(res, rawToken, nextExpiresAt);
  }

  req.authUser = {
    id: session.user.id,
    email: session.user.email,
    isSample: session.user.isSample,
    timezone: session.user.settings?.timezone ?? env.DEFAULT_TIMEZONE,
    consentVersion: session.user.settings?.consentVersion ?? null,
    consentAt: session.user.settings?.consentAt ?? null,
    aiReflectionConsent: session.user.settings?.aiReflectionConsent ?? false,
    baselineAssessmentId: session.user.settings?.baselineAssessmentId ?? null,
    onboardingDoneAt: session.user.settings?.onboardingDoneAt ?? null,
    followupSkippedAt: session.user.settings?.followupSkippedAt ?? null,
    sessionId: session.id,
  };

  next();
}
