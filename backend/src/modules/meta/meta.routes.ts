import { Router, type Request, type Response } from 'express';
import { env } from '../../config/env.js';
import { loadTriggersCatalog } from '../../config/triggers.js';
import { prisma } from '../../db/prisma.js';
import { MAX_CHECKINS_PER_DAY } from '../../engines/checkinStats.js';
import { sendError, sendSuccess } from '../../lib/httpResponse.js';

export async function getHealthHandler(_req: Request, res: Response): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    sendSuccess(res, { status: 'ok', db: 'ok' });
  } catch {
    sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Layanan basis data belum siap.');
  }
}

export function getMetaHandler(_req: Request, res: Response): void {
  sendSuccess(res, {
    policyVersion: env.POLICY_VERSION,
    defaultTimezone: env.DEFAULT_TIMEZONE,
    limits: {
      maxCheckinsPerDay: MAX_CHECKINS_PER_DAY,
      maxTriggersPerCheckin: 3,
      maxOtherTriggerContextLength: 100,
    },
    scales: {
      mood: { min: 1, max: 5 },
      energy: { min: 1, max: 5 },
      stress: { min: 1, max: 10 },
    },
    triggers: loadTriggersCatalog(),
  });
}

export function createMetaRouter(): Router {
  const router = Router();
  router.get('/health', getHealthHandler);
  router.get('/meta', getMetaHandler);
  return router;
}
