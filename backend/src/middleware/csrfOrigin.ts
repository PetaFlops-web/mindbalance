import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../lib/httpResponse.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function matchesOrigin(headerValue: string, expectedOrigin: string): boolean {
  try {
    return new URL(headerValue).origin === new URL(expectedOrigin).origin;
  } catch {
    return false;
  }
}

export function csrfOriginMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const requestedWith = req.headers['x-requested-with'];
  if (typeof requestedWith !== 'string' || requestedWith !== 'mindbalance') {
    next(
      new AppError(
        403,
        'CSRF_FORBIDDEN',
        'Permintaan ditolak karena header keamanan tidak valid.',
      ),
    );
    return;
  }

  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;

  if (typeof originHeader === 'string') {
    if (!matchesOrigin(originHeader, env.FRONTEND_ORIGIN)) {
      next(new AppError(403, 'CSRF_FORBIDDEN', 'Asal permintaan tidak diizinkan.'));
      return;
    }
    next();
    return;
  }

  if (typeof refererHeader === 'string' && matchesOrigin(refererHeader, env.FRONTEND_ORIGIN)) {
    next();
    return;
  }

  next(new AppError(403, 'CSRF_FORBIDDEN', 'Asal permintaan tidak diizinkan.'));
}
