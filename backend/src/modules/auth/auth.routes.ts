import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import {
  createLoginIpLimiter,
  createLoginLimiter,
  createRegisterLimiter,
} from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import {
  loginController,
  logoutController,
  registerController,
} from './auth.controller.js';
import { loginSchema, registerSchema } from './auth.schema.js';

export interface CreateAuthRouterOptions {
  enableRateLimit?: boolean;
}

export function createAuthRouter(options: CreateAuthRouterOptions = {}): Router {
  const router = Router();
  const enableRateLimit = options.enableRateLimit ?? true;
  const loginLimiter = createLoginLimiter();
  const loginMiddlewares = enableRateLimit
    ? [createLoginIpLimiter(), loginLimiter]
    : [loginLimiter];
  const registerMiddlewares = enableRateLimit ? [createRegisterLimiter()] : [];

  router.post(
    '/register',
    ...registerMiddlewares,
    validateBody(registerSchema),
    registerController,
  );
  router.post(
    '/login',
    ...loginMiddlewares,
    validateBody(loginSchema),
    loginController,
  );
  router.post('/logout', requireAuth, logoutController);

  return router;
}
