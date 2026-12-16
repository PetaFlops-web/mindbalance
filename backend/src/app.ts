import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { AiGateway } from './ai/gateway.js';
import { env } from './config/env.js';
import { sendSuccess } from './lib/httpResponse.js';
import { requireAuth } from './middleware/auth.js';
import { requireConsent } from './middleware/consentGuard.js';
import { csrfOriginMiddleware } from './middleware/csrfOrigin.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { httpLogger } from './middleware/logger.js';
import { createGlobalLimiter } from './middleware/rateLimit.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { createAssessmentsRouter } from './modules/assessments/assessments.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createCheckinsRouter } from './modules/checkins/checkins.routes.js';
import { createCopingRouter } from './modules/coping/coping.routes.js';
import { createHelpRouter } from './modules/help/help.routes.js';
import { createInsightsRouter } from './modules/insights/insights.routes.js';
import { createMeRouter } from './modules/me/me.routes.js';
import { createMetaRouter } from './modules/meta/meta.routes.js';
import { createReflectionsRouter } from './modules/reflections/reflections.routes.js';
import { createDaySummaryRouter } from './modules/summary/summary.routes.js';
import { createTrendsRouter } from './modules/trends/trends.routes.js';

export interface CreateAppOptions {
  enableRateLimit?: boolean;
  mountTestRoutes?: boolean;
  insightsAiGateway?: AiGateway;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();

  if (env.TRUST_PROXY > 0) {
    app.set('trust proxy', env.TRUST_PROXY);
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
        },
      },
    }),
  );
  app.use(compression());
  app.use(requestIdMiddleware);
  app.use(httpLogger);

  if (env.ENABLE_CORS) {
    app.use(
      cors({
        origin: env.FRONTEND_ORIGIN,
        credentials: true,
      }),
    );
  }

  const enableRateLimit = options.enableRateLimit ?? true;
  if (enableRateLimit) {
    app.use('/api', createGlobalLimiter());
  }

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use('/api', csrfOriginMiddleware);

  app.use('/api', createMetaRouter());
  app.use('/api/auth', createAuthRouter({ enableRateLimit }));
  app.use('/api/me', createMeRouter({ enableRateLimit }));
  app.use('/api/checkins', createCheckinsRouter());
  app.use('/api/coping', createCopingRouter());
  app.use('/api/help', createHelpRouter());
  app.use('/api/reflections', createReflectionsRouter());
  app.use('/api/day-summary', createDaySummaryRouter());
  app.use('/api/assessments', createAssessmentsRouter());
  app.use('/api/trends', createTrendsRouter());
  app.use('/api/insights', createInsightsRouter(options.insightsAiGateway));

  if (env.NODE_ENV === 'test' && options.mountTestRoutes) {
    app.get('/api/_test/consent-protected', requireAuth, requireConsent, (_req, res) => {
      sendSuccess(res, { ok: true });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
