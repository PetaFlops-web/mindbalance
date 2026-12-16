import { Router } from 'express';
import { getHelpGuideController } from './help.controller.js';

export function createHelpRouter(): Router {
  const router = Router();
  router.get('/guide', getHelpGuideController);
  return router;
}
