import type { Request, Response } from 'express';
import type { AiGateway } from '../../ai/gateway.js';
import { sendSuccess } from '../../lib/httpResponse.js';
import type { InsightIdParams } from './insights.schema.js';
import { getDailyInsights, getInsightExplanation } from './insights.service.js';
import { getAuthUser } from '../../utils/auth.helper.js';

export function createInsightsController(aiGateway?: AiGateway) {
  return {
    async getDaily(req: Request, res: Response): Promise<void> {
      const authUser = getAuthUser(req.authUser);
      const data = await getDailyInsights(authUser.id, authUser.timezone, {
        aiReflectionConsent: authUser.aiReflectionConsent,
        aiGatewayOverride: aiGateway,
      });
      sendSuccess(res, data);
    },

    async getExplanation(req: Request, res: Response): Promise<void> {
      const authUser = getAuthUser(req.authUser);

      const params = req.params as unknown as InsightIdParams;
      const data = await getInsightExplanation(authUser.id, params.id);
      sendSuccess(res, data);
    },
  };
}
