import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError, sendError } from '../lib/httpResponse.js';
import { logger } from './logger.js';

interface BodyParserError extends Error {
  status?: number;
  type?: string;
}

export function notFoundHandler(_req: Request, res: Response): void {
  sendError(res, 404, 'NOT_FOUND', 'Endpoint tidak ditemukan.');
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    sendError(res, err.status, err.code, err.message, err.details);
    return;
  }

  const bodyErr = err as BodyParserError;
  if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
    sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Ukuran data yang dikirim melebihi batas.');
    return;
  }

  if (err instanceof SyntaxError && bodyErr?.status === 400) {
    sendError(res, 400, 'INVALID_JSON', 'Format JSON tidak valid.');
    return;
  }

  const log = req.log ?? logger;
  const errObj = err as { name?: unknown; code?: unknown; message?: unknown } | undefined;
  log.error(
    {
      requestId: req.requestId,
      err:
        env.NODE_ENV === 'production'
          ? {
              name: typeof errObj?.name === 'string' ? errObj.name : 'Error',
              code: typeof errObj?.code === 'string' ? errObj.code : undefined,
              message: typeof errObj?.message === 'string' ? errObj.message : 'Unknown error',
            }
          : err,
    },
    'Unhandled backend error',
  );

  sendError(
    res,
    500,
    'INTERNAL_ERROR',
    'Terjadi kendala pada server. Silakan coba lagi beberapa saat.',
  );
}
