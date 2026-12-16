import { loadSafetyKeywordsCatalog } from '../../config/safetyKeywords.js';
import {
  evaluateGentleStressDaily,
  evaluateStressStreakDaily,
  evaluateTextMatch,
  evaluateWho5Gentle,
  evaluateWho5Low,
} from '../../engines/safetyRules.js';
import { shiftIsoDate } from '../../lib/dateUtils.js';
import type { SafetyFlag } from '../../types/http.js';
import {
  getMaxStressForDates,
  hasSafetyEventOnLocalDate,
  recordSafetyEvent,
} from './safety.repository.js';

/**
 * Mengevaluasi aturan tanda bahaya dua tingkat setelah check-in disimpan:
 * - Tingkat 2 (`crisis`): nilai stres tertinggi = 10 pada dua hari lokal berturut-turut, maks 1x/hari.
 * - Tingkat 1 (`gentle`): nilai stres tertinggi hari itu >= 9 (termasuk saat Tingkat 2 sudah tampil hari ini).
 */
export async function evaluateAfterCheckin(
  userId: string,
  localDateStr: string,
  now: Date,
): Promise<SafetyFlag> {
  const yesterdayDateStr = shiftIsoDate(localDateStr, -1);
  const [maxStressByDate, crisisAlreadyShownToday] = await Promise.all([
    getMaxStressForDates(userId, [yesterdayDateStr, localDateStr]),
    hasSafetyEventOnLocalDate(userId, localDateStr),
  ]);

  const todayMaxStress = maxStressByDate.get(localDateStr) ?? null;
  const yesterdayMaxStress = maxStressByDate.get(yesterdayDateStr) ?? null;

  if (
    evaluateStressStreakDaily({
      todayMaxStress,
      yesterdayMaxStress,
      crisisAlreadyShownToday,
    })
  ) {
    await recordSafetyEvent(userId, 'STRESS_STREAK', localDateStr, now);
    return {
      triggered: true,
      tier: 2,
      reasons: ['STRESS_STREAK'],
      screen: 'crisis',
    };
  }

  if (evaluateGentleStressDaily(todayMaxStress)) {
    return {
      triggered: true,
      tier: 1,
      reasons: ['STRESS_HIGH_DAILY'],
      screen: 'gentle',
    };
  }

  return { triggered: false };
}

/**
 * Mengevaluasi teks bebas pengguna terhadap kata kunci tanda bahaya tanpa AI (`TEXT_MATCH`, maks 1x/hari).
 * Tidak pernah mencatat teks asli pengguna ke database atau log.
 */
export async function evaluateTextForSafety(
  userId: string,
  texts: readonly (string | null | undefined)[],
  localDateStr: string,
  now: Date,
): Promise<SafetyFlag> {
  const catalog = loadSafetyKeywordsCatalog();
  if (!evaluateTextMatch(texts, catalog)) {
    return { triggered: false };
  }

  const crisisAlreadyShownToday = await hasSafetyEventOnLocalDate(userId, localDateStr);
  if (crisisAlreadyShownToday) {
    return { triggered: false };
  }

  await recordSafetyEvent(userId, 'TEXT_MATCH', localDateStr, now);

  return {
    triggered: true,
    tier: 2,
    reasons: ['TEXT_MATCH'],
    screen: 'crisis',
  };
}

/**
 * Mengevaluasi skor persen WHO-5 dua tingkat setelah asesmen disimpan:
 * - Tingkat 2 (`WHO5_LOW`): skor <= 28 dan layar tanda bahaya belum tampil hari ini.
 * - Tingkat 1 (`WHO5_UNDER_50`): skor < 50 (atau fallback saat <= 28 tetapi Tingkat 2 sudah tampil hari ini).
 */
export async function evaluateAfterAssessment(
  userId: string,
  scorePct: number,
  localDateStr: string,
  now: Date,
): Promise<SafetyFlag> {
  if (evaluateWho5Low(scorePct)) {
    const crisisAlreadyShownToday = await hasSafetyEventOnLocalDate(userId, localDateStr);
    if (!crisisAlreadyShownToday) {
      await recordSafetyEvent(userId, 'WHO5_LOW', localDateStr, now);
      return {
        triggered: true,
        tier: 2,
        reasons: ['WHO5_LOW'],
        screen: 'crisis',
      };
    }

    return {
      triggered: true,
      tier: 1,
      reasons: ['WHO5_UNDER_50'],
      screen: 'gentle',
    };
  }

  if (evaluateWho5Gentle(scorePct)) {
    return {
      triggered: true,
      tier: 1,
      reasons: ['WHO5_UNDER_50'],
      screen: 'gentle',
    };
  }

  return { triggered: false };
}
