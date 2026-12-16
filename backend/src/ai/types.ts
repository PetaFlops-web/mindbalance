import type { ZodType } from 'zod';
import type { InsightType } from '../engines/insightStats.js';

export type AiErrorCode =
  | 'AI_NOT_CONFIGURED'
  | 'AI_TIMEOUT'
  | 'AI_NETWORK'
  | 'AI_PROVIDER_ERROR'
  | 'AI_QUOTA_EXCEEDED'
  | 'AI_RATE_LIMITED'
  | 'AI_CIRCUIT_OPEN'
  | 'AI_GUARD_REJECTED';

export class AiError extends Error {
  readonly code: AiErrorCode;
  readonly retryable: boolean;

  constructor(code: AiErrorCode, message: string, retryable = false) {
    super(message);
    this.name = 'AiError';
    this.code = code;
    this.retryable = retryable;
  }
}

export interface AiGenerateJsonRequest<TOutput> {
  system: string;
  input: unknown;
  schema: ZodType<TOutput>;
  timeoutMs: number;
}

export interface AiProvider {
  readonly name: string;
  isConfigured(): boolean;
  generateJson<TOutput>(req: AiGenerateJsonRequest<TOutput>): Promise<TOutput>;
}

export interface DeidentifiedInsightFact {
  id: string;
  type: InsightType;
  facts: Record<string, string | number>;
}

export interface GeneratedInsightTextItem {
  id: string;
  text: string;
}

export interface GeneratedSolutionItem {
  title: string;
  action: string;
  reason: string;
}

export interface DeidentifiedSolutionContext {
  latestStress: number | null;
  latestEnergy: number | null;
  topTriggers: readonly string[];
  otherContexts: readonly string[];
  recentReflections: ReadonlyArray<{
    hard: string | null;
    good: string | null;
  }>;
}

export interface GeneratedInsightBundle {
  items: GeneratedInsightTextItem[];
  solutions: GeneratedSolutionItem[];
}
