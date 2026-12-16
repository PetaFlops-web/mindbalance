import type { Request, Response } from 'express';
import { localDate } from '../../engines/localDate.js';
import { AppError, sendSuccess } from '../../lib/httpResponse.js';
import { clearSessionCookie } from '../../middleware/auth.js';
import type { ConsentInput, DeleteMeInput, UpdateSettingsInput } from './me.schema.js';
import {
  buildUserExport,
  completeOnboarding,
  deleteAccount,
  getProfile,
  submitConsent,
  updateUserSettings,
} from './me.service.js';
import { getAuthUser } from '../../utils/auth.helper.js';


export async function getMeController(req: Request, res: Response): Promise<void> {
  const authUser = getAuthUser(req.authUser);
  const userId = authUser.id;
  const profile = await getProfile(userId);
  sendSuccess(res, profile);
}

export async function postConsentController(req: Request, res: Response): Promise<void> {
  const authUser = getAuthUser(req.authUser)  ;
  const userId = authUser.id;
  const input = req.body as ConsentInput;
  const profile = await submitConsent(userId, input);
  sendSuccess(res, profile);
}

export async function patchSettingsController(req: Request, res: Response): Promise<void> {
  const authUser = getAuthUser(req.authUser);
  const userId = authUser.id;
  const input = req.body as UpdateSettingsInput;
  const profile = await updateUserSettings(userId, input);
  sendSuccess(res, profile);
}

export async function postOnboardingCompleteController(
  req: Request,
  res: Response,
): Promise<void> {
  const authUser = getAuthUser(req.authUser);
  const userId = authUser.id;
  const profile = await completeOnboarding(userId);
  sendSuccess(res, profile);
}

export async function getExportController(req: Request, res: Response): Promise<void> {
  const authUser = getAuthUser(req.authUser);
  if (!authUser) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
  }

  const exportPayload = await buildUserExport(authUser.id);
  const datePart = localDate(new Date(), authUser.timezone);
  const filename = `mindbalance-export-${datePart}.json`;

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(JSON.stringify(exportPayload, null, 2));
}

export async function deleteMeController(req: Request, res: Response): Promise<void> {
  const authUser = getAuthUser(req.authUser);
  const userId = authUser.id;
  const input = req.body as DeleteMeInput;
  await deleteAccount(userId, input.password);
  clearSessionCookie(res);
  res.status(204).send();
}
