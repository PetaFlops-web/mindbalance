import type { Request, Response } from 'express';
import { sendSuccess } from '../../lib/httpResponse.js';
import { getAuthUser } from '../../utils/auth.helper.js';
import type {
  CreateAssessmentInput,
  FollowupPromptInput,
} from './assessments.schema.js';
import {
  getAssessmentHistory,
  getWho5Instrument,
  handleFollowupPrompt,
  submitAssessment,
} from './assessments.service.js';

export function getWho5InstrumentController(_req: Request, res: Response): void {
  sendSuccess(res, getWho5Instrument());
}

export async function postAssessmentController(
  req: Request,
  res: Response,
): Promise<void> {
  const authUser = getAuthUser(req.authUser);
  const input = req.body as CreateAssessmentInput;
  const result = await submitAssessment(authUser.id, authUser.timezone, input);
  sendSuccess(res, result.assessment, 201, result.safety);
}

export async function getAssessmentsController(
  req: Request,
  res: Response,
): Promise<void> {
  const authUser = getAuthUser(req.authUser);
  const history = await getAssessmentHistory(authUser.id);
  sendSuccess(res, history);
}

export async function postFollowupPromptController(
  req: Request,
  res: Response,
): Promise<void> {
  const authUser = getAuthUser(req.authUser);
  const input = req.body as FollowupPromptInput;
  const result = await handleFollowupPrompt(authUser.id, input);
  sendSuccess(res, result);
}
