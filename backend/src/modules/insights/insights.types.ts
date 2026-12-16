import type { InsightType } from '../../engines/insightStats.js';
import type { InsightSolutionItem } from '../../engines/solutionFallback.js';

export type InsightStatus = 'insufficient_data' | 'ready' | 'no_pattern' | 'unavailable';

export interface InsightPublicItem {
  id: string;
  type: InsightType;
  text: string;
}

export type { InsightSolutionItem };

export interface InsightsDailyResponseData {
  status: InsightStatus;
  daysWithCheckin: number;
  required: number;
  items: InsightPublicItem[];
  solutions: InsightSolutionItem[];
  message?: string;
  disclaimer?: string;
}

export interface InsightExplanationData {
  insightId: string;
  type: InsightType;
  summaryText: string;
  explanation: string;
  facts: Record<string, unknown>;
  disclaimer: string;
}
