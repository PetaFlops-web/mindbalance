import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireConsent } from '../../middleware/consentGuard.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../middleware/validate.js';
import {
  getLatestCheckinController,
  listCheckinsController,
  postCheckinController,
  putCheckinTriggersController,
} from './checkins.controller.js';
import {
  checkinIdParamsSchema,
  createCheckinSchema,
  listCheckinsQuerySchema,
  setTriggersSchema,
} from './checkins.schema.js';

export function createCheckinsRouter(): Router {
  const router = Router();

  router.use(requireAuth, requireConsent);

  router.post('/', validateBody(createCheckinSchema), postCheckinController);
  router.get('/latest', getLatestCheckinController);
  router.get('/', validateQuery(listCheckinsQuerySchema), listCheckinsController);
  router.put(
    '/:id/triggers',
    validateParams(checkinIdParamsSchema),
    validateBody(setTriggersSchema),
    putCheckinTriggersController,
  );

  return router;
}
