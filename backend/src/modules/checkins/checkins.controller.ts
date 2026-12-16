import type { Request, Response } from 'express';
import { sendSuccess } from '../../lib/httpResponse.js';
import type {
  CreateCheckinInput,
  ListCheckinsQuery,
  SetTriggersInput,
} from './checkins.schema.js';
import {
  createCheckin,
  getLatestCheckin,
  listCheckins,
  setCheckinTriggers,
  getAuthContext,
} from './checkins.service.js';

export async function postCheckinController(req: Request, res: Response): Promise<void> {
  const { userId, timezone } = getAuthContext(req.authUser);
  const input = req.body as CreateCheckinInput;
  const result = await createCheckin(userId, timezone, input);
  sendSuccess(res, result.data, result.created ? 201 : 200, result.safety);
}

export async function getLatestCheckinController(
  req: Request,
  res: Response,
): Promise<void> {
  const { userId, timezone } = getAuthContext(req.authUser);
  const result = await getLatestCheckin(userId, timezone);
  sendSuccess(res, result);
}

export async function listCheckinsController(
  req: Request,
  res: Response,
): Promise<void> {
  const { userId, timezone } = getAuthContext(req.authUser);
  const query = (req.validatedQuery ?? {}) as ListCheckinsQuery;
  const result = await listCheckins(userId, timezone, query);
  sendSuccess(res, result);
}

export async function putCheckinTriggersController(
  req: Request,
  res: Response,
): Promise<void> {
  const { userId, timezone } = getAuthContext(req.authUser);
  const rawId = req.params.id;
  const checkinId = typeof rawId === 'string' ? rawId : '';
  const input = req.body as SetTriggersInput;
  const result = await setCheckinTriggers(userId, timezone, checkinId, input);
  sendSuccess(res, result.data, 200, result.safety);
}
