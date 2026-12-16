import type { Request, Response } from 'express';
import { sendSuccess } from '../../lib/httpResponse.js';
import type { UpsertReflectionInput } from './reflections.schema.js';
import { saveReflection } from './reflections.service.js';
import { getAuthUser } from '../../utils/auth.helper.js';

export async function putReflectionController(
  req: Request,
  res: Response,
): Promise<void> {

  const authUser = getAuthUser(req.authUser);

  const rawDate = req.params.date;
  const targetDateStr = typeof rawDate === 'string' ? rawDate : '';
  const input = req.body as UpsertReflectionInput;

  const result = await saveReflection(
    authUser.id,
    authUser.timezone,
    targetDateStr,
    input,
  );
  sendSuccess(res, result.reflection, 200, result.safety);
}
