import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireConsent } from '../../middleware/consentGuard.js';
import { validateBody } from '../../middleware/validate.js';
import {
  getAssessmentsController,
  getWho5InstrumentController,
  postAssessmentController,
  postFollowupPromptController,
} from './assessments.controller.js';
import {
  createAssessmentSchema,
  followupPromptSchema,
} from './assessments.schema.js';

export function createAssessmentsRouter(): Router {
  const router = Router();

  router.use(requireAuth, requireConsent);

  router.get('/who5', getWho5InstrumentController);
  router.get('/', getAssessmentsController);
  router.post('/', validateBody(createAssessmentSchema), postAssessmentController);
  router.post(
    '/followup-prompt',
    validateBody(followupPromptSchema),
    postFollowupPromptController,
  );

  return router;
}
