import type { Request, RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { sendError } from '../lib/httpResponse.js';

function createJsonLimiter(input: {
  windowMs: number;
  limit: number;
  message: string;
  keyGenerator: (req: Request) => string;
}): RequestHandler {
  return rateLimit({
    windowMs: input.windowMs,
    limit: input.limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: input.keyGenerator,
    handler: (_req, res) => {
      sendError(res, 429, 'RATE_LIMITED', input.message);
    },
  });
}

export function createGlobalLimiter(maxRequests = env.RATE_LIMIT_GLOBAL_MAX): RequestHandler {
  return createJsonLimiter({
    windowMs: 60 * 1000,
    limit: maxRequests,
    message: 'Terlalu banyak permintaan dalam waktu singkat. Coba lagi sebentar lagi.',
    keyGenerator: (req) => ipKeyGenerator(req.ip ?? '127.0.0.1'),
  });
}

export function createLoginLimiter(maxAttempts = env.RATE_LIMIT_LOGIN_MAX): RequestHandler {
  return createJsonLimiter({
    windowMs: 15 * 60 * 1000,
    limit: maxAttempts,
    message: 'Terlalu banyak percobaan masuk. Tunggu beberapa menit sebelum mencoba lagi.',
    keyGenerator: (req) => {
      const ip = ipKeyGenerator(req.ip ?? '127.0.0.1');
      const body = req.body as { email?: unknown } | undefined;
      const email =
        typeof body?.email === 'string' ? body.email.trim().toLowerCase() : 'anonymous';
      return `${ip}:${email}`;
    },
  });
}

export function createLoginIpLimiter(maxAttempts = env.RATE_LIMIT_LOGIN_MAX * 3): RequestHandler {
  return createJsonLimiter({
    windowMs: 15 * 60 * 1000,
    limit: maxAttempts,
    message: 'Terlalu banyak percobaan masuk dari perangkat ini. Tunggu beberapa menit sebelum mencoba lagi.',
    keyGenerator: (req) => ipKeyGenerator(req.ip ?? '127.0.0.1'),
  });
}

export function createRegisterLimiter(maxAttempts = 20): RequestHandler {
  return createJsonLimiter({
    windowMs: 15 * 60 * 1000,
    limit: maxAttempts,
    message: 'Terlalu banyak percobaan pendaftaran. Coba lagi beberapa menit lagi.',
    keyGenerator: (req) => ipKeyGenerator(req.ip ?? '127.0.0.1'),
  });
}

export function createDeleteAccountLimiter(maxAttempts = 10): RequestHandler {
  return createJsonLimiter({
    windowMs: 15 * 60 * 1000,
    limit: maxAttempts,
    message: 'Terlalu banyak percobaan penghapusan akun. Tunggu beberapa menit sebelum mencoba lagi.',
    keyGenerator: (req) => req.authUser?.id ?? ipKeyGenerator(req.ip ?? '127.0.0.1'),
  });
}

export function createExportLimiter(maxAttempts = 10): RequestHandler {
  return createJsonLimiter({
    windowMs: 15 * 60 * 1000,
    limit: maxAttempts,
    message: 'Terlalu banyak permintaan ekspor data. Tunggu beberapa menit sebelum mencoba lagi.',
    keyGenerator: (req) => req.authUser?.id ?? ipKeyGenerator(req.ip ?? '127.0.0.1'),
  });
}
