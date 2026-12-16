import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import {
  createDeleteAccountLimiter,
  createExportLimiter,
} from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import {
  deleteMeController,
  getExportController,
  getMeController,
  patchSettingsController,
  postConsentController,
  postOnboardingCompleteController,
} from './me.controller.js';
import { consentSchema, deleteMeSchema, updateSettingsSchema } from './me.schema.js';

export interface CreateMeRouterOptions {
  enableRateLimit?: boolean;
}

export function createMeRouter(options: CreateMeRouterOptions = {}): Router {
  const router = Router();
  const enableRateLimit = options.enableRateLimit ?? true;
  const deleteMiddlewares = enableRateLimit ? [createDeleteAccountLimiter()] : [];
  const exportMiddlewares = enableRateLimit ? [createExportLimiter()] : [];

  router.use(requireAuth);

  router.get('/', getMeController);
  router.post('/consent', validateBody(consentSchema), postConsentController);
  router.patch('/settings', validateBody(updateSettingsSchema), patchSettingsController);
  router.post('/onboarding/complete', postOnboardingCompleteController);
  router.get('/export', ...exportMiddlewares, getExportController);
  router.delete(
    '/',
    ...deleteMiddlewares,
    validateBody(deleteMeSchema),
    deleteMeController,
  );

  return router;
}
