export const WHO5_ITEM_COUNT = 5;
export const WHO5_OPTION_MIN = 0;
export const WHO5_OPTION_MAX = 5;
export const REASSESSMENT_INTERVAL_DAYS = 7;
export const ASSESSMENT_NON_DIAGNOSTIC_DISCLAIMER = 'Ini gambaran dirimu, bukan diagnosis.';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface Who5Score {
  rawScore: number;
  scorePct: number;
}

export interface ReassessmentDueInput {
  baselineLocalDate: string | null;
  hasFollowup: boolean;
  followupSkippedAt: Date | null;
  todayLocalDate: string;
}

export interface AssessmentComparison {
  baselineRaw: number;
  followupRaw: number;
  baselinePct: number;
  followupPct: number;
  deltaRaw: number;
  deltaPct: number;
}

/**
 * Menghitung skor WHO-5:
 * tepat 5 jawaban bilangan bulat 0..5 -> rawScore (0..25), scorePct = rawScore * 4 (0..100).
 */
export function scoreWho5(answers: readonly number[]): Who5Score {
  if (answers.length !== WHO5_ITEM_COUNT) {
    throw new Error(`WHO-5 membutuhkan tepat ${WHO5_ITEM_COUNT} jawaban.`);
  }

  let rawScore = 0;
  for (const answer of answers) {
    if (
      !Number.isInteger(answer) ||
      answer < WHO5_OPTION_MIN ||
      answer > WHO5_OPTION_MAX
    ) {
      throw new Error(
        `Setiap jawaban WHO-5 harus bilangan bulat ${WHO5_OPTION_MIN}..${WHO5_OPTION_MAX}.`,
      );
    }
    rawScore += answer;
  }

  return {
    rawScore,
    scorePct: rawScore * 4,
  };
}

/**
 * Menentukan apakah pengguna perlu diajak mengisi pengukuran ulang WHO-5:
 * true bila sudah ada baseline, belum ada followup, belum memilih Lewati, dan hari ke >= 7.
 */
export function isReassessmentDue(input: ReassessmentDueInput): boolean {
  if (
    input.baselineLocalDate === null ||
    input.hasFollowup ||
    input.followupSkippedAt !== null
  ) {
    return false;
  }

  const baselineMs = Date.parse(`${input.baselineLocalDate}T00:00:00.000Z`);
  const todayMs = Date.parse(`${input.todayLocalDate}T00:00:00.000Z`);
  if (!Number.isFinite(baselineMs) || !Number.isFinite(todayMs)) {
    return false;
  }

  const daysElapsed = Math.floor((todayMs - baselineMs) / MS_PER_DAY);
  return daysElapsed >= REASSESSMENT_INTERVAL_DAYS;
}

/**
 * Menghitung perbandingan skor pengukuran awal dan pengukuran ulang terbaru.
 */
export function buildAssessmentComparison(
  baseline: { rawScore: number; scorePct: number } | null,
  latestFollowup: { rawScore: number; scorePct: number } | null,
): AssessmentComparison | null {
  if (!baseline || !latestFollowup) {
    return null;
  }

  return {
    baselineRaw: baseline.rawScore,
    followupRaw: latestFollowup.rawScore,
    baselinePct: baseline.scorePct,
    followupPct: latestFollowup.scorePct,
    deltaRaw: latestFollowup.rawScore - baseline.rawScore,
    deltaPct: latestFollowup.scorePct - baseline.scorePct,
  };
}
