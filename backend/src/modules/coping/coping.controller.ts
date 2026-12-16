import type { Request, Response } from 'express';
import { sendSuccess } from '../../lib/httpResponse.js';
import type {
  CreateCopingRatingInput,
  GetCopingStatsQuery,
  GetCopingSuggestionsQuery,
} from './coping.schema.js';
import {
  createCopingRating,
  getCopingStats,
  getCopingSuggestions,
} from './coping.service.js';
import { getAuthUser } from '../../utils/auth.helper.js';

export async function getCopingSuggestionsController(
  req: Request,
  res: Response,
): Promise<void> {
  const query = (req.validatedQuery ?? { recentKeys: [] }) as GetCopingSuggestionsQuery;
  const authUser = getAuthUser(req.authUser);
  const result = await getCopingSuggestions(authUser.id, authUser.timezone, query);
  sendSuccess(res, result);
}

export async function postCopingRatingController(
  req: Request,
  res: Response,
): Promise<void> {
  const authUser = getAuthUser(req.authUser);
  const input = req.body as CreateCopingRatingInput;
  const result = await createCopingRating(authUser.id, authUser.timezone, input);
  sendSuccess(res, result.data, 201, result.safety);
}

export async function getCopingStatsController(
  req: Request,
  res: Response,
): Promise<void> {
  const authUser = getAuthUser(req.authUser);
  const query = (req.validatedQuery ?? {}) as GetCopingStatsQuery;
  const result = await getCopingStats(authUser.id, authUser.timezone, query);
  sendSuccess(res, result);
}