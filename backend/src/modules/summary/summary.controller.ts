import type { Request, Response } from 'express';
import { sendSuccess } from '../../lib/httpResponse.js';
import type { DaySummaryQuery } from './summary.schema.js';
import { getDaySummary } from './summary.service.js';
import { getAuthUser } from '../../utils/auth.helper.js';

export async function getDaySummaryController(
  req: Request,
  res: Response,
): Promise<void> {
  
  const authUser = getAuthUser(req.authUser);
  const query = (req.validatedQuery ?? {}) as DaySummaryQuery;
  const summary = await getDaySummary(authUser.id, authUser.timezone, query);
  sendSuccess(res, summary);
}
