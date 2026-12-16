import type { Request, Response } from 'express';
import { sendSuccess } from '../../lib/httpResponse.js';
import { getPublicHelpGuide } from './help.service.js';

export function getHelpGuideController(_req: Request, res: Response): void {
  const guide = getPublicHelpGuide();
  res.set('Cache-Control', 'public, max-age=300');
  sendSuccess(res, guide);
}
