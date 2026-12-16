import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';
import { AppError } from '../lib/httpResponse.js';
import type { ErrorDetail } from '../types/http.js';

function formatIssues(issues: Array<{ path: PropertyKey[]; message: string }>): ErrorDetail[] {
  return issues.map((issue) => ({
    path: issue.path.map(String).join('.') || 'body',
    issue: issue.message,
  }));
}

export function validateBody<T>(schema: z.ZodType<T>): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      next(
        new AppError(
          422,
          'VALIDATION_ERROR',
          'Data yang dikirim belum sesuai.',
          formatIssues(parsed.error.issues),
        ),
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<T>(schema: z.ZodType<T>): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(
        new AppError(
          422,
          'VALIDATION_ERROR',
          'Parameter kueri tidak valid.',
          formatIssues(parsed.error.issues),
        ),
      );
      return;
    }
    req.validatedQuery = parsed.data;
    next();
  };
}

export function validateParams<T>(schema: z.ZodType<T>): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      next(
        new AppError(
          422,
          'VALIDATION_ERROR',
          'Parameter jalur tidak valid.',
          formatIssues(parsed.error.issues),
        ),
      );
      return;
    }
    Object.assign(req.params, parsed.data);
    next();
  };
}
