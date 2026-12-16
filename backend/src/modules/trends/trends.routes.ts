import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireConsent } from '../../middleware/consentGuard.js';
import { validateQuery } from '../../middleware/validate.js';
import { getTrendsController } from './trends.controller.js';
import { trendsQuerySchema } from './trends.schema.js';

export function createTrendsRouter(): Router {
  const router = Router();

  router.use(requireAuth, requireConsent);

  router.get('/', validateQuery(trendsQuerySchema), getTrendsController);

  return router;
}
