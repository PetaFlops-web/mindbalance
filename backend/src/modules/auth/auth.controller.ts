import type { Request, Response } from 'express';
import { AppError, sendSuccess } from '../../lib/httpResponse.js';
import { clearSessionCookie, setSessionCookie } from '../../middleware/auth.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';
import { loginUser, logoutUser, registerUser } from './auth.service.js';

export async function registerController(req: Request, res: Response): Promise<void> {
  const input = req.body as RegisterInput;
  const result = await registerUser(input);
  setSessionCookie(res, result.rawToken, result.expiresAt);
  sendSuccess(res, { user: result.user }, 201);
}

export async function loginController(req: Request, res: Response): Promise<void> {
  const input = req.body as LoginInput;
  const result = await loginUser(input);
  setSessionCookie(res, result.rawToken, result.expiresAt);
  sendSuccess(res, { user: result.user }, 200);
}

export async function logoutController(req: Request, res: Response): Promise<void> {
  const authUser = req.authUser;

  if (!authUser) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
  }

  await logoutUser(authUser.id, authUser.sessionId);

  clearSessionCookie(res);
  
  sendSuccess(res, { loggedOut: true }, 200);
}
