import { createAiGateway, type AiGateway } from '../../ai/gateway.js';
import { loadCopingCatalog } from '../../config/coping.js';
import { loadSolutionTemplatesCatalog } from '../../config/solutionTemplates.js';
import { loadTriggersCatalog, type TriggerCategory } from '../../config/triggers.js';
import { explainInsightFact } from '../../engines/insightExplain.js';
import {
  INSIGHT_MAX_ITEMS,
  INSIGHT_MIN_DISTINCT_DAYS,
  INSIGHT_WINDOW_DAYS,
  computeInsightCandidates,
  type InsightType,
} from '../../engines/insightStats.js';
import { localDate } from '../../engines/localDate.js';
import {
  selectFallbackSolutions,
  type InsightSolutionItem,
} from '../../engines/solutionFallback.js';
import { decryptField } from '../../lib/crypto.js';
import { shiftIsoDate } from '../../lib/dateUtils.js';
import { AppError } from '../../lib/httpResponse.js';
import { logger } from '../../middleware/logger.js';
import {
  countDistinctCheckinDaysByUser,
  findInsightBatchByUserAndDate,
  findInsightByIdForUser,
  findInsightSourcesWindowByUser,
  findLatestAndTodayCheckinMeta,
  saveInsightBatchForDay,
  type StoredInsightBatch,
} from './insights.repository.js';
import type {
  InsightExplanationData,
  InsightsDailyResponseData,
} from './insights.types.js';

export const INSIGHT_DISCLAIMER = 'Ini gambaran dari catatanmu, bukan diagnosis.';
const MESSAGE_INSUFFICIENT =
  'Terus catat check-in pada minimal 5 hari berbeda supaya MindBalance dapat mengenali polamu.';
const MESSAGE_NO_PATTERN = 'Belum terlihat pola yang jelas, terus catat ya.';
const MESSAGE_UNAVAILABLE =
  'Ringkasan insight belum tersedia saat ini. Grafik, solusi templat, dan catatanmu tetap dapat dilihat seperti biasa.';

let defaultAiGateway: AiGateway | null = null;
const inFlightDailyInsights = new Map<string, Promise<InsightsDailyResponseData>>();

function getDefaultAiGateway(): AiGateway {
  if (!defaultAiGateway) {
    defaultAiGateway = createAiGateway();
  }
  return defaultAiGateway;
}

function buildFallbackSolutionsForMeta(
  latest: {
    mood: number;
    energy: number;
    stress: number;
    triggers: TriggerCategory[];
  } | null,
): InsightSolutionItem[] {
  const catalog = loadSolutionTemplatesCatalog();
  return selectFallbackSolutions({
    catalog,
    triggers: latest?.triggers ?? [],
    stress: latest?.stress ?? null,
    energy: latest?.energy ?? null,
  });
}

function formatStoredBatch(
  batch: StoredInsightBatch,
  daysWithCheckin: number,
  fallbackSolutions: readonly InsightSolutionItem[],
): InsightsDailyResponseData {
  const solutions =
    batch.solutions.length > 0 ? batch.solutions : [...fallbackSolutions];

  if (batch.status === 'no_pattern') {
    return {
      status: 'no_pattern',
      daysWithCheckin,
      required: INSIGHT_MIN_DISTINCT_DAYS,
      items: [],
      solutions,
      message: MESSAGE_NO_PATTERN,
    };
  }

  return {
    status: 'ready',
    daysWithCheckin,
    required: INSIGHT_MIN_DISTINCT_DAYS,
    items: batch.insights.map((item) => ({
      id: item.id,
      type: item.type,
      text: item.text,
    })),
    solutions,
    disclaimer: INSIGHT_DISCLAIMER,
  };
}

export interface GetDailyInsightsOptions {
  /** Izinkan pengiriman ringkasan refleksi ke Gemini AI (default false / fail-closed). */
  aiReflectionConsent?: boolean;
  aiGatewayOverride?: AiGateway;
}

/**
 * Mengambil insight harian + solusi Peran 2 milik `userId`:
 * - Sebelum 5 hari berbeda: status `insufficient_data` dengan solusi templat non-AI tanpa memanggil Gemini.
 * - Mendukung regenerasi jika check-in hari ini diedit setelah batch dibuat (dalam kuota harian AI).
 * - Hanya mendekripsi & mengirim refleksi 7 hari terakhir ke AI bila `aiReflectionConsent === true`.
 * - Fallback solusi non-AI otomatis jika layanan AI gagal atau kuota habis.
 */
export async function getDailyInsights(
  userId: string,
  timezone: string,
  options: GetDailyInsightsOptions = {},
): Promise<InsightsDailyResponseData> {
  const includeReflections = options.aiReflectionConsent === true;
  const aiGatewayOverride = options.aiGatewayOverride;
  const todayLocalDate = localDate(new Date(), timezone);
  const inFlightKey = `${userId}:${todayLocalDate}:${includeReflections ? '1' : '0'}`;

  const existingInFlight = inFlightDailyInsights.get(inFlightKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const workPromise = computeDailyInsights({
    userId,
    todayLocalDate,
    includeReflections,
    aiGatewayOverride,
  });

  inFlightDailyInsights.set(inFlightKey, workPromise);
  try {
    return await workPromise;
  } finally {
    inFlightDailyInsights.delete(inFlightKey);
  }
}

async function computeDailyInsights(params: {
  userId: string;
  todayLocalDate: string;
  includeReflections: boolean;
  aiGatewayOverride?: AiGateway;
}): Promise<InsightsDailyResponseData> {
  const { userId, todayLocalDate, includeReflections, aiGatewayOverride } = params;
  const [existingBatch, daysWithCheckin, checkinMeta] = await Promise.all([
    findInsightBatchByUserAndDate(userId, todayLocalDate),
    countDistinctCheckinDaysByUser(userId),
    findLatestAndTodayCheckinMeta(userId, todayLocalDate),
  ]);

  const fallbackSolutions = buildFallbackSolutionsForMeta(checkinMeta.latest);

  const isTodayCheckinNewerThanBatch =
    existingBatch !== null &&
    checkinMeta.todayUpdatedAt !== null &&
    (existingBatch.checkinUpdatedAt === null ||
      checkinMeta.todayUpdatedAt.getTime() >
        existingBatch.checkinUpdatedAt.getTime());

  if (existingBatch && !isTodayCheckinNewerThanBatch) {
    return formatStoredBatch(existingBatch, daysWithCheckin, fallbackSolutions);
  }

  if (daysWithCheckin < INSIGHT_MIN_DISTINCT_DAYS) {
    return {
      status: 'insufficient_data',
      daysWithCheckin,
      required: INSIGHT_MIN_DISTINCT_DAYS,
      items: [],
      solutions: fallbackSolutions,
      message: MESSAGE_INSUFFICIENT,
    };
  }

  const windowStart28 = shiftIsoDate(todayLocalDate, -(INSIGHT_WINDOW_DAYS - 1));
  const reflectionStart7 = shiftIsoDate(todayLocalDate, -6);

  const sources = await findInsightSourcesWindowByUser(
    userId,
    windowStart28,
    reflectionStart7,
    todayLocalDate,
    { includeReflections },
  );

  const triggerCatalog = loadTriggersCatalog();
  const triggerLabels = Object.fromEntries(
    triggerCatalog.map((item) => [item.code, item.label]),
  );
  const copingTitleByKey = new Map(
    loadCopingCatalog().map((entry) => [entry.key, entry.title]),
  );

  const candidates = computeInsightCandidates({
    rows: sources.checkins,
    triggerLabels,
    copingRatings: sources.copingRatings.map((row) => ({
      suggestionKey: row.suggestionKey,
      suggestionTitle: copingTitleByKey.get(row.suggestionKey) ?? row.suggestionKey,
      moodBefore: row.moodBefore,
      moodAfter: row.moodAfter,
    })),
    endDate: todayLocalDate,
    maxItems: INSIGHT_MAX_ITEMS,
  });

  if (candidates.length === 0) {
    const saved = await saveInsightBatchForDay(
      userId,
      todayLocalDate,
      'no_pattern',
      [],
      fallbackSolutions,
      checkinMeta.todayUpdatedAt,
    );
    return formatStoredBatch(saved, daysWithCheckin, fallbackSolutions);
  }

  const otherContextWindowStart = shiftIsoDate(todayLocalDate, -13);
  const otherContexts = sources.checkins
    .filter(
      (row) =>
        row.localDate >= otherContextWindowStart && row.otherContextEnc !== null,
    )
    .map((row) => decryptField(row.otherContextEnc!))
    .slice(-5);

  const recentReflections = includeReflections
    ? sources.reflections.map((row) => ({
        hard: row.hardEnc !== null ? decryptField(row.hardEnc) : null,
        good: row.goodEnc !== null ? decryptField(row.goodEnc) : null,
      }))
    : [];

  const gateway = aiGatewayOverride ?? getDefaultAiGateway();
  try {
    let generatedItems: Array<{ id: string; text: string }>;
    let resolvedSolutions: InsightSolutionItem[];

    if (typeof gateway.generateInsightsAndSolutions === 'function') {
      const bundle = await gateway.generateInsightsAndSolutions({
        userId,
        localDate: todayLocalDate,
        candidates,
        solutionContext: {
          latestStress: checkinMeta.latest?.stress ?? null,
          latestEnergy: checkinMeta.latest?.energy ?? null,
          topTriggers: (checkinMeta.latest?.triggers ?? []).map(
            (code) => triggerLabels[code] ?? code,
          ),
          otherContexts,
          recentReflections,
        },
      });
      generatedItems = bundle.items;
      resolvedSolutions = bundle.solutions.map((s) => ({
        ...s,
        source: 'ai',
      }));
    } else {
      generatedItems = await gateway.generateInsightsFromCandidates({
        userId,
        localDate: todayLocalDate,
        candidates,
      });
      resolvedSolutions = fallbackSolutions;
    }

    const textByCandidateId = new Map(generatedItems.map((g) => [g.id, g.text]));
    const itemsToSave = candidates.map((candidate, index) => ({
      type: candidate.type,
      text: textByCandidateId.get(candidate.id) ?? '',
      facts: candidate.facts as unknown as Record<string, unknown>,
      position: index + 1,
    }));

    const saved = await saveInsightBatchForDay(
      userId,
      todayLocalDate,
      'ready',
      itemsToSave,
      resolvedSolutions,
      checkinMeta.todayUpdatedAt,
    );
    return formatStoredBatch(saved, daysWithCheckin, fallbackSolutions);
  } catch (err) {
    const errObj = err as { name?: unknown; code?: unknown } | undefined;
    logger.warn(
      {
        userId,
        localDate: todayLocalDate,
        errName: typeof errObj?.name === 'string' ? errObj.name : 'Error',
        errCode: typeof errObj?.code === 'string' ? errObj.code : undefined,
      },
      'Gagal menghasilkan insight AI, menggunakan cadangan templat',
    );
    return {
      status: 'unavailable',
      daysWithCheckin,
      required: INSIGHT_MIN_DISTINCT_DAYS,
      items: [],
      solutions: fallbackSolutions,
      message: MESSAGE_UNAVAILABLE,
    };
  }
}

/**
 * Mengembalikan penjelasan deterministik ("Kenapa muncul ini?") berbasis fakta tersimpan.
 */
export async function getInsightExplanation(
  userId: string,
  insightId: string,
): Promise<InsightExplanationData> {
  const row = await findInsightByIdForUser(userId, insightId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Insight tidak ditemukan.');
  }

  const facts =
    row.facts && typeof row.facts === 'object' && !Array.isArray(row.facts)
      ? (row.facts as Record<string, unknown>)
      : {};
  const type = row.type as InsightType;

  return {
    insightId: row.id,
    type,
    summaryText: row.text,
    explanation: explainInsightFact(type, facts),
    facts,
    disclaimer: INSIGHT_DISCLAIMER,
  };
}
