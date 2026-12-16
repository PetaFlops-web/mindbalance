import { Router } from 'express';
import type { AiGateway } from '../../ai/gateway.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireConsent } from '../../middleware/consentGuard.js';
import { validateParams } from '../../middleware/validate.js';
import { createInsightsController } from './insights.controller.js';
import { insightIdParamsSchema } from './insights.schema.js';

export function createInsightsRouter(aiGateway?: AiGateway): Router {
  const router = Router();
  const controller = createInsightsController(aiGateway);

  router.use(requireAuth, requireConsent);

  router.get('/', (req, res) => controller.getDaily(req, res));
  router.get(
    '/:id/explanation',
    validateParams(insightIdParamsSchema),
    (req, res) => controller.getExplanation(req, res),
  );

  return router;
}
