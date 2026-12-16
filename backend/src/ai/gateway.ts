import type { AiGuardContent } from '../config/aiContent.js';
import { loadAiGuardContent } from '../config/aiContent.js';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import type { InsightCandidate } from '../engines/insightStats.js';
import { toDbDate } from '../lib/dateUtils.js';
import {
  aiInsightBatchResponseSchema,
  aiInsightRole2ResponseSchema,
  buildDeidentifiedInsightInput,
  buildDeidentifiedSolutionContext,
  validateAiInsightBatch,
  validateAiSolutions,
} from './guard.js';
import { INSIGHT_SYSTEM_PROMPT_V1 } from './prompts/insight.v1.js';
import { INSIGHT_SYSTEM_PROMPT_V2 } from './prompts/insight.v2.js';
import { createGeminiProvider } from './providers/gemini.js';
import {
  AiError,
  type AiProvider,
  type GeneratedInsightBundle,
  type GeneratedInsightTextItem,
} from './types.js';

export interface AiQuotaStore {
  consumeQuota(input: {
    userId: string;
    localDate: string;
    userLimit: number;
    globalLimit: number;
  }): Promise<{ allowed: boolean; reason?: 'USER_LIMIT' | 'GLOBAL_LIMIT' }>;
}

export interface AiSolutionPromptContextInput {
  latestStress: number | null;
  latestEnergy: number | null;
  topTriggers: readonly string[];
  otherContexts?: readonly string[];
  recentReflections?: ReadonlyArray<{ hard?: string | null; good?: string | null }>;
}

export interface AiGateway {
  generateInsightsFromCandidates(input: {
    userId: string;
    localDate: string;
    candidates: readonly InsightCandidate[];
  }): Promise<GeneratedInsightTextItem[]>;
  generateInsightsAndSolutions(input: {
    userId: string;
    localDate: string;
    candidates: readonly InsightCandidate[];
    solutionContext: AiSolutionPromptContextInput;
  }): Promise<GeneratedInsightBundle>;
}

export interface CreateAiGatewayOptions {
  provider?: AiProvider;
  quotaStore?: AiQuotaStore;
  guardContent?: AiGuardContent;
  timeoutMs?: number;
  userDailyLimit?: number;
  globalDailyLimit?: number;
  perMinuteLimit?: number;
  circuitFailureThreshold?: number;
  circuitOpenMs?: number;
  retryDelayMs?: number;
  nowFn?: () => number;
}

export function createPrismaAiQuotaStore(): AiQuotaStore {
  return {
    async consumeQuota({ userId, localDate, userLimit, globalLimit }) {
      const dbDate = toDbDate(localDate);
      return prisma.$transaction(async (tx) => {
        const globalAgg = await tx.aiUsage.aggregate({
          where: { localDate: dbDate },
          _sum: { count: true },
        });
        const totalToday = globalAgg._sum.count ?? 0;
        if (totalToday >= globalLimit) {
          return { allowed: false, reason: 'GLOBAL_LIMIT' as const };
        }

        const existing = await tx.aiUsage.findUnique({
          where: { userId_localDate: { userId, localDate: dbDate } },
          select: { count: true },
        });
        if (existing && existing.count >= userLimit) {
          return { allowed: false, reason: 'USER_LIMIT' as const };
        }

        await tx.aiUsage.upsert({
          where: { userId_localDate: { userId, localDate: dbDate } },
          create: { userId, localDate: dbDate, count: 1 },
          update: { count: { increment: 1 } },
        });

        return { allowed: true };
      });
    },
  };
}

/**
 * Gateway AI dengan kuota harian per-user & global, rate limit 3/menit,
 * 1x retry galat jaringan, pemutus sirkuit (circuit breaker), dan pagar output.
 */
export function createAiGateway(options: CreateAiGatewayOptions = {}): AiGateway {
  const provider =
    options.provider ??
    createGeminiProvider({
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL,
    });
  const quotaStore = options.quotaStore ?? createPrismaAiQuotaStore();
  const timeoutMs = options.timeoutMs ?? env.AI_TIMEOUT_MS;
  const userDailyLimit = options.userDailyLimit ?? env.AI_DAILY_USER_LIMIT;
  const globalDailyLimit = options.globalDailyLimit ?? env.AI_DAILY_GLOBAL_LIMIT;
  const perMinuteLimit = options.perMinuteLimit ?? 3;
  const failureThreshold = options.circuitFailureThreshold ?? 3;
  const circuitOpenMs = options.circuitOpenMs ?? 60_000;
  const retryDelayMs = options.retryDelayMs ?? (env.NODE_ENV === 'test' ? 0 : 300);
  const nowFn = options.nowFn ?? Date.now;

  const minuteBuckets = new Map<string, number[]>();
  let consecutiveProviderFailures = 0;
  let circuitOpenUntil = 0;

  function sweepStaleMinuteBuckets(cutoff: number): void {
    for (const [key, timestamps] of minuteBuckets.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        minuteBuckets.delete(key);
      } else {
        minuteBuckets.set(key, fresh);
      }
    }
  }

  function checkMinuteRateLimit(userId: string): void {
    const now = nowFn();
    const cutoff = now - 60_000;
    if (minuteBuckets.size > 500) {
      sweepStaleMinuteBuckets(cutoff);
    }
    const recent = (minuteBuckets.get(userId) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= perMinuteLimit) {
      minuteBuckets.set(userId, recent);
      throw new AiError(
        'AI_RATE_LIMITED',
        'Terlalu banyak permintaan insight dalam satu menit.',
        false,
      );
    }
    recent.push(now);
    minuteBuckets.set(userId, recent);
  }

  async function runResilientAiCall<T>(
    userId: string,
    localDate: string,
    callProvider: (guardContent: AiGuardContent) => Promise<T>,
  ): Promise<T> {
    if (!provider.isConfigured()) {
      throw new AiError(
        'AI_NOT_CONFIGURED',
        'Layanan AI belum dikonfigurasi pada environment server.',
        false,
      );
    }

    if (nowFn() < circuitOpenUntil) {
      throw new AiError(
        'AI_CIRCUIT_OPEN',
        'Pemutus sirkuit AI sedang aktif sementara waktu.',
        false,
      );
    }

    checkMinuteRateLimit(userId);

    const quota = await quotaStore.consumeQuota({
      userId,
      localDate,
      userLimit: userDailyLimit,
      globalLimit: globalDailyLimit,
    });
    if (!quota.allowed) {
      throw new AiError(
        'AI_QUOTA_EXCEEDED',
        quota.reason === 'GLOBAL_LIMIT'
          ? 'Kuota harian global layanan AI telah tercapai.'
          : 'Kuota harian layanan AI pengguna telah tercapai.',
        false,
      );
    }

    const guardContent = options.guardContent ?? loadAiGuardContent();

    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const result = await callProvider(guardContent);
        consecutiveProviderFailures = 0;
        circuitOpenUntil = 0;
        return result;
      } catch (err) {
        lastErr = err;
        if (err instanceof AiError && err.retryable && attempt === 0) {
          if (retryDelayMs > 0) {
            const jitter = Math.floor(Math.random() * 200);
            await new Promise((resolve) => setTimeout(resolve, retryDelayMs + jitter));
          }
          continue;
        }
        break;
      }
    }

    if (!(lastErr instanceof AiError) || lastErr.code !== 'AI_GUARD_REJECTED') {
      consecutiveProviderFailures += 1;
      if (consecutiveProviderFailures >= failureThreshold) {
        circuitOpenUntil = nowFn() + circuitOpenMs;
      }
    }

    if (lastErr instanceof AiError) {
      throw lastErr;
    }
    throw new AiError('AI_PROVIDER_ERROR', 'Pemanggilan layanan AI gagal.');
  }

  return {
    async generateInsightsFromCandidates({ userId, localDate, candidates }) {
      const deidentified = buildDeidentifiedInsightInput(candidates);
      return runResilientAiCall(userId, localDate, async (guardContent) => {
        const response = await provider.generateJson({
          system: INSIGHT_SYSTEM_PROMPT_V1,
          input: { items: deidentified },
          schema: aiInsightBatchResponseSchema,
          timeoutMs,
        });
        return validateAiInsightBatch({
          items: response.items,
          expectedFacts: deidentified,
          guardContent,
        });
      });
    },

    async generateInsightsAndSolutions({
      userId,
      localDate,
      candidates,
      solutionContext,
    }) {
      const deidentifiedCandidates = buildDeidentifiedInsightInput(candidates);
      const deidentifiedContext = buildDeidentifiedSolutionContext(solutionContext);

      return runResilientAiCall(userId, localDate, async (guardContent) => {
        const response = await provider.generateJson({
          system: INSIGHT_SYSTEM_PROMPT_V2,
          input: {
            candidates: deidentifiedCandidates,
            solutionContext: deidentifiedContext,
          },
          schema: aiInsightRole2ResponseSchema,
          timeoutMs,
        });

        const items = validateAiInsightBatch({
          items: response.items,
          expectedFacts: deidentifiedCandidates,
          guardContent,
        });
        const solutions = validateAiSolutions({
          solutions: response.solutions,
          guardContent,
        });

        return { items, solutions };
      });
    },
  };
}
