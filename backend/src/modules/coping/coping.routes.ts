import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireConsent } from '../../middleware/consentGuard.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import {
  getCopingStatsController,
  getCopingSuggestionsController,
  postCopingRatingController,
} from './coping.controller.js';
import {
  createCopingRatingSchema,
  getCopingStatsQuerySchema,
  getCopingSuggestionsQuerySchema,
} from './coping.schema.js';

export function createCopingRouter(): Router {
  const router = Router();

  router.use(requireAuth, requireConsent);

  router.get(
    '/suggestions',
    validateQuery(getCopingSuggestionsQuerySchema),
    getCopingSuggestionsController,
  );
  router.post(
    '/ratings',
    validateBody(createCopingRatingSchema),
    postCopingRatingController,
  );
  router.get(
    '/stats',
    validateQuery(getCopingStatsQuerySchema),
    getCopingStatsController,
  );

  return router;
}
