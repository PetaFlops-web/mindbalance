import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const SAFE_REQUEST_ID_RE = /^[a-zA-Z0-9._-]{1,64}$/;

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const raw = req.headers['x-request-id'];
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  const id = SAFE_REQUEST_ID_RE.test(trimmed) ? trimmed : randomUUID();
  req.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}
