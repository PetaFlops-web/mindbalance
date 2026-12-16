import type { Request, Response } from 'express';
import { sendSuccess } from '../../lib/httpResponse.js';
import { getAuthUser } from '../../utils/auth.helper.js';
import type { TrendsQuery } from './trends.schema.js';
import { getUserTrends } from './trends.service.js';

export async function getTrendsController(
  req: Request,
  res: Response,
): Promise<void> {
  const authUser = getAuthUser(req.authUser);

  const query = (req.validatedQuery ?? { range: 'week' }) as TrendsQuery;
  const trends = await getUserTrends(authUser.id, authUser.timezone, query);
  sendSuccess(res, trends);
}
