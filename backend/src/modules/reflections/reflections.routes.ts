import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireConsent } from '../../middleware/consentGuard.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import { putReflectionController } from './reflections.controller.js';
import {
  reflectionDateParamsSchema,
  upsertReflectionSchema,
} from './reflections.schema.js';

export function createReflectionsRouter(): Router {
  const router = Router();

  router.use(requireAuth, requireConsent);

  router.put(
    '/:date',
    validateParams(reflectionDateParamsSchema),
    validateBody(upsertReflectionSchema),
    putReflectionController,
  );

  return router;
}
