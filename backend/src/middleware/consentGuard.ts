import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../lib/httpResponse.js';

export function requireConsent(req: Request, _res: Response, next: NextFunction): void {
  const user = req.authUser;
  if (!user) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.'));
    return;
  }

  if (user.consentVersion !== env.POLICY_VERSION) {
    next(
      new AppError(
        403,
        'CONSENT_REQUIRED',
        'Persetujuan privasi terbaru diperlukan sebelum melanjutkan.',
      ),
    );
    return;
  }

  next();
}
