import { z } from 'zod';
import type { AiGuardContent } from '../config/aiContent.js';
import type { InsightCandidate } from '../engines/insightStats.js';
import { scrubPii } from '../lib/piiScrub.js';
import {
  AiError,
  type DeidentifiedInsightFact,
  type DeidentifiedSolutionContext,
  type GeneratedInsightTextItem,
  type GeneratedSolutionItem,
} from './types.js';

export const MAX_INSIGHT_TEXT_LENGTH = 280;
export const MAX_REFLECTION_AI_SNIPPET_LENGTH = 200;
export const MAX_SOLUTION_TITLE_LENGTH = 100;
export const MAX_SOLUTION_ACTION_LENGTH = 240;
export const MAX_SOLUTION_REASON_LENGTH = 180;

export const aiInsightBatchResponseSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        text: z.string().trim().min(10).max(MAX_INSIGHT_TEXT_LENGTH),
      }),
    )
    .min(1)
    .max(3),
});

export const aiInsightRole2ResponseSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        text: z.string().trim().min(10).max(MAX_INSIGHT_TEXT_LENGTH),
      }),
    )
    .min(1)
    .max(3),
  solutions: z
    .array(
      z.object({
        title: z.string().trim().min(5).max(MAX_SOLUTION_TITLE_LENGTH),
        action: z.string().trim().min(10).max(MAX_SOLUTION_ACTION_LENGTH),
        reason: z.string().trim().min(5).max(MAX_SOLUTION_REASON_LENGTH),
      }),
    )
    .min(2)
    .max(3),
});

export type AiInsightBatchResponse = z.infer<typeof aiInsightBatchResponseSchema>;
export type AiInsightRole2Response = z.infer<typeof aiInsightRole2ResponseSchema>;

/**
 * Menyaring kandidat fakta insight menjadi muatan whitelist tanpa PII dan tanpa tanggal kalender.
 */
export function buildDeidentifiedInsightInput(
  candidates: readonly InsightCandidate[],
): DeidentifiedInsightFact[] {
  return candidates.map((candidate): DeidentifiedInsightFact => {
    switch (candidate.type) {
      case 'weekly_stress_diff': {
        const f = candidate.facts as InsightCandidate<'weekly_stress_diff'>['facts'];
        return {
          id: candidate.id,
          type: candidate.type,
          facts: {
            direction: f.direction,
            currentWeekAvg: f.currentWeekAvg,
            previousWeekAvg: f.previousWeekAvg,
            diff: f.diff,
            currentWeekDays: f.currentWeekDays,
            previousWeekDays: f.previousWeekDays,
          },
        };
      }
      case 'weekday_energy': {
        const f = candidate.facts as InsightCandidate<'weekday_energy'>['facts'];
        return {
          id: candidate.id,
          type: candidate.type,
          facts: {
            weekdayName: f.weekdayName,
            weekdayAvg: f.weekdayAvg,
            overallAvg: f.overallAvg,
            diff: f.diff,
            observations: f.observations,
          },
        };
      }
      case 'stress_trend': {
        const f = candidate.facts as InsightCandidate<'stress_trend'>['facts'];
        return {
          id: candidate.id,
          type: candidate.type,
          facts: {
            direction: f.direction,
            firstHalfAvg: f.firstHalfAvg,
            secondHalfAvg: f.secondHalfAvg,
            diff: f.diff,
            firstHalfDays: f.firstHalfDays,
            secondHalfDays: f.secondHalfDays,
          },
        };
      }
      case 'top_trigger': {
        const f = candidate.facts as InsightCandidate<'top_trigger'>['facts'];
        return {
          id: candidate.id,
          type: candidate.type,
          facts: {
            label: f.label,
            count: f.count,
            totalCheckins: f.totalCheckins,
            sharePct: f.sharePct,
          },
        };
      }
      case 'focus_stress': {
        const f = candidate.facts as InsightCandidate<'focus_stress'>['facts'];
        return {
          id: candidate.id,
          type: candidate.type,
          facts: {
            direction: f.direction,
            correlation: f.correlation,
            days: f.days,
          },
        };
      }
      case 'coping_helpful': {
        const f = candidate.facts as InsightCandidate<'coping_helpful'>['facts'];
        return {
          id: candidate.id,
          type: candidate.type,
          facts: {
            suggestionTitle: f.suggestionTitle,
            avgMoodDelta: f.avgMoodDelta,
            ratingsCount: f.ratingsCount,
          },
        };
      }
    }
  });
}

function extractNumbers(text: string): number[] {
  const matches = text.match(/\d+(?:[.,]\d+)?/g);
  if (!matches) {
    return [];
  }
  return matches
    .map((token) => Number(token.replace(',', '.')))
    .filter((num) => Number.isFinite(num));
}

function extractAllowedNumbersFromFacts(facts: Record<string, string | number>): Set<number> {
  const allowed = new Set<number>();
  for (const val of Object.values(facts)) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      allowed.add(Math.abs(val));
      allowed.add(val);
    } else if (typeof val === 'string') {
      for (const embedded of extractNumbers(val)) {
        allowed.add(Math.abs(embedded));
        allowed.add(embedded);
      }
    }
  }
  return allowed;
}

function countSentences(text: string): number {
  const normalizedDecimals = text.replace(/(\d)\.(\d)/g, '$1,$2');
  const parts = normalizedDecimals
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return parts.length;
}

function hasBannedTermOrPattern(text: string, guardContent: AiGuardContent): string | null {
  const normalized = text.toLowerCase();

  for (const term of guardContent.bannedTerms) {
    const lowerTerm = term.toLowerCase();
    const escaped = lowerTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    if (regex.test(normalized)) {
      return term;
    }
  }

  for (const rawPattern of guardContent.bannedPatterns) {
    const regex = new RegExp(rawPattern, 'i');
    if (regex.test(text)) {
      return rawPattern;
    }
  }

  return null;
}

function hasCautiousMarker(text: string, guardContent: AiGuardContent): boolean {
  const normalized = text.toLowerCase();
  return guardContent.cautiousMarkers.some((marker) =>
    normalized.includes(marker.toLowerCase()),
  );
}

/**
 * Memvalidasi keluaran batch AI sesuai pagar keamanan dan akurasi angka fakta.
 * Bila salah satu item melanggar, melempar `AiError('AI_GUARD_REJECTED')` untuk menggagalkan seluruh batch.
 */
export function validateAiInsightBatch(input: {
  items: readonly GeneratedInsightTextItem[];
  expectedFacts: readonly DeidentifiedInsightFact[];
  guardContent: AiGuardContent;
}): GeneratedInsightTextItem[] {
  const { items, expectedFacts, guardContent } = input;

  if (items.length !== expectedFacts.length) {
    throw new AiError(
      'AI_GUARD_REJECTED',
      `Jumlah item AI (${items.length}) tidak cocok dengan jumlah fakta (${expectedFacts.length}).`,
    );
  }

  const byId = new Map<string, GeneratedInsightTextItem>();
  for (const item of items) {
    if (byId.has(item.id)) {
      throw new AiError('AI_GUARD_REJECTED', `ID insight duplikat dari AI: ${item.id}`);
    }
    byId.set(item.id, { id: item.id, text: item.text.trim() });
  }

  const ordered: GeneratedInsightTextItem[] = [];
  for (const expected of expectedFacts) {
    const item = byId.get(expected.id);
    if (!item) {
      throw new AiError('AI_GUARD_REJECTED', `ID insight ${expected.id} hilang dari keluaran AI.`);
    }

    if (item.text.length < 10 || item.text.length > MAX_INSIGHT_TEXT_LENGTH) {
      throw new AiError(
        'AI_GUARD_REJECTED',
        `Panjang teks insight (${item.text.length}) di luar batas.`,
      );
    }

    if (countSentences(item.text) > 2) {
      throw new AiError('AI_GUARD_REJECTED', 'Teks insight melebihi 2 kalimat.');
    }

    const bannedHit = hasBannedTermOrPattern(item.text, guardContent);
    if (bannedHit) {
      throw new AiError(
        'AI_GUARD_REJECTED',
        `Teks insight mengandung istilah/pola terlarang (${bannedHit}).`,
      );
    }

    if (!hasCautiousMarker(item.text, guardContent)) {
      throw new AiError(
        'AI_GUARD_REJECTED',
        'Teks insight tidak mengandung penanda kehati-hatian.',
      );
    }

    const allowedNumbers = extractAllowedNumbersFromFacts(expected.facts);
    const numbersInText = extractNumbers(item.text);
    for (const num of numbersInText) {
      if (!allowedNumbers.has(num)) {
        throw new AiError(
          'AI_GUARD_REJECTED',
          `Teks insight menyebut angka (${num}) yang tidak ada di facts.`,
        );
      }
    }

    ordered.push(item);
  }

  return ordered;
}

function truncateAndScrub(text: string | null | undefined, maxLen: number): string | null {
  if (typeof text !== 'string') {
    return null;
  }
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const scrubbed = scrubPii(trimmed);
  return scrubbed.length > maxLen ? scrubbed.slice(0, maxLen) : scrubbed;
}

/**
 * Membentuk konteks Peran 2 tanpa PII dan tanpa catatan coping:
 * konteks "Lainnya" (<= 100 char) dan refleksi 7 hari terakhir (dipotong <= 200 char/entri)
 * wajib melalui `scrubPii` sebelum dikirim ke penyedia AI.
 */
export function buildDeidentifiedSolutionContext(input: {
  latestStress: number | null;
  latestEnergy: number | null;
  topTriggers: readonly string[];
  otherContexts?: readonly string[];
  recentReflections?: ReadonlyArray<{ hard?: string | null; good?: string | null }>;
}): DeidentifiedSolutionContext {
  const otherContexts: string[] = [];
  for (const ctx of input.otherContexts ?? []) {
    const cleaned = truncateAndScrub(ctx, 100);
    if (cleaned) {
      otherContexts.push(cleaned);
    }
  }

  const recentReflections: Array<{ hard: string | null; good: string | null }> = [];
  for (const ref of (input.recentReflections ?? []).slice(-7)) {
    const hard = truncateAndScrub(ref.hard, MAX_REFLECTION_AI_SNIPPET_LENGTH);
    const good = truncateAndScrub(ref.good, MAX_REFLECTION_AI_SNIPPET_LENGTH);
    if (hard !== null || good !== null) {
      recentReflections.push({ hard, good });
    }
  }

  return {
    latestStress: input.latestStress,
    latestEnergy: input.latestEnergy,
    topTriggers: input.topTriggers.slice(0, 5),
    otherContexts: otherContexts.slice(0, 5),
    recentReflections,
  };
}

/**
 * Memvalidasi keluaran solusi Peran 2 sesuai pagar keamanan dan batas gaya bahasa.
 */
export function validateAiSolutions(input: {
  solutions: readonly GeneratedSolutionItem[];
  guardContent: AiGuardContent;
}): GeneratedSolutionItem[] {
  const { solutions, guardContent } = input;
  if (solutions.length < 2 || solutions.length > 3) {
    throw new AiError(
      'AI_GUARD_REJECTED',
      `Jumlah solusi AI (${solutions.length}) harus antara 2 hingga 3.`,
    );
  }

  const seenTitles = new Set<string>();
  const validated: GeneratedSolutionItem[] = [];

  for (const sol of solutions) {
    const title = sol.title.trim();
    const action = sol.action.trim();
    const reason = sol.reason.trim();

    if (
      title.length < 5 ||
      title.length > MAX_SOLUTION_TITLE_LENGTH ||
      action.length < 10 ||
      action.length > MAX_SOLUTION_ACTION_LENGTH ||
      reason.length < 5 ||
      reason.length > MAX_SOLUTION_REASON_LENGTH
    ) {
      throw new AiError('AI_GUARD_REJECTED', 'Panjang bidang solusi AI di luar batas.');
    }

    const titleKey = title.toLowerCase();
    if (seenTitles.has(titleKey)) {
      throw new AiError('AI_GUARD_REJECTED', 'Judul solusi AI duplikat.');
    }
    seenTitles.add(titleKey);

    for (const fieldText of [title, action, reason]) {
      const bannedHit = hasBannedTermOrPattern(fieldText, guardContent);
      if (bannedHit) {
        throw new AiError(
          'AI_GUARD_REJECTED',
          `Solusi AI mengandung istilah/pola terlarang (${bannedHit}).`,
        );
      }
    }

    validated.push({ title, action, reason });
  }

  return validated;
}
