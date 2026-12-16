import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireConsent } from '../../middleware/consentGuard.js';
import { validateQuery } from '../../middleware/validate.js';
import { getDaySummaryController } from './summary.controller.js';
import { daySummaryQuerySchema } from './summary.schema.js';

export function createDaySummaryRouter(): Router {
  const router = Router();

  router.use(requireAuth, requireConsent);

  router.get('/', validateQuery(daySummaryQuerySchema), getDaySummaryController);

  return router;
}
