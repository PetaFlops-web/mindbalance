import type { Response } from 'express';
import type { ErrorDetail, SafetyFlag } from '../types/http.js';

export class AppError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ErrorDetail[];

  public constructor(
    status: number,
    code: string,
    message: string,
    details?: ErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (details) {
      this.details = details;
    }
  }
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  status = 200,
  safety?: SafetyFlag,
): Response {
  const payload = safety
    ? { status: 'success' as const, data, safety }
    : { status: 'success' as const, data };
  return res.status(status).json(payload);
}

export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: ErrorDetail[],
): Response {
  return res.status(status).json({
    status: 'error' as const,
    error: details ? { code, message, details } : { code, message },
  });
}
