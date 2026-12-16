import { loadCopingCatalog } from '../../config/coping.js';
import { deriveCheckinContext } from '../../engines/checkinStats.js';
import { selectCopingSuggestions } from '../../engines/copingSelector.js';
import {
  computeBenefitScores,
  computeCopingStats,
  countTrailingUnhelpfulStreak,
  extractCompletedKeysForDate,
  extractRecentRatedKeys,
} from '../../engines/copingStats.js';
import { localDate } from '../../engines/localDate.js';
import { encryptField } from '../../lib/crypto.js';
import { shiftIsoDate } from '../../lib/dateUtils.js';
import { AppError } from '../../lib/httpResponse.js';
import type { SafetyFlag } from '../../types/http.js';
import { evaluateTextForSafety } from '../safety/safety.service.js';
import {
  createCopingRatingRecord,
  findCheckinForCopingRating,
  findLatestCheckinForCoping,
  listCopingRatingsForUser,
} from './coping.repository.js';
import type {
  CreateCopingRatingInput,
  GetCopingStatsQuery,
  GetCopingSuggestionsQuery,
} from './coping.schema.js';
import type {
  CopingContextSnapshot,
  CopingSuggestionsData,
  CreatedCopingRatingData,
} from './coping.types.js';

export async function getCopingSuggestions(
  userId: string,
  timezone: string,
  query: GetCopingSuggestionsQuery,
): Promise<CopingSuggestionsData> {
  const now = new Date();
  const todayLocalDate = localDate(now, timezone);
  const catalog = loadCopingCatalog();
  const [latest, ratings] = await Promise.all([
    findLatestCheckinForCoping(userId),
    listCopingRatingsForUser(userId, { take: 200 }),
  ]);

  const context: CopingContextSnapshot = latest
    ? {
        hasCheckin: true,
        checkinId: latest.id,
        localDate: latest.localDate.toISOString().slice(0, 10),
        mood: latest.mood,
        energy: latest.energy,
        stress: latest.stress,
        ...deriveCheckinContext({ energy: latest.energy, stress: latest.stress }),
        triggers: latest.triggers,
      }
    : {
        hasCheckin: false,
        checkinId: null,
        localDate: null,
        mood: null,
        energy: null,
        stress: null,
        stressHigh: false,
        energyLow: false,
        triggers: [],
      };

  const benefitScores = computeBenefitScores(ratings);
  const recent24hKeys = extractRecentRatedKeys(ratings, now);
  const completedTodayKeys = extractCompletedKeysForDate(ratings, todayLocalDate);
  const recentShownKeys = Array.from(
    new Set([...query.recentKeys, ...recent24hKeys]),
  );

  const suggestions = selectCopingSuggestions(catalog, {
    stress: context.stress,
    energy: context.energy,
    triggers: context.triggers,
    benefitScores,
    recentShownKeys,
  });

  return {
    suggestions,
    context,
    completedTodayKeys,
  };
}

export async function createCopingRating(
  userId: string,
  timezone: string,
  input: CreateCopingRatingInput,
): Promise<{
  data: CreatedCopingRatingData;
  safety: SafetyFlag;
}> {
  const catalog = loadCopingCatalog();
  const validKey = catalog.some((entry) => entry.key === input.suggestionKey);
  if (!validKey) {
    throw new AppError(
      422,
      'VALIDATION_ERROR',
      'Kunci saran coping tidak ditemukan dalam katalog.',
      [{ path: 'suggestionKey', issue: 'Saran coping tidak dikenal.' }],
    );
  }

  const now = new Date();
  const todayLocalDate = localDate(now, timezone);

  const checkinLookup = await findCheckinForCopingRating(
    userId,
    todayLocalDate,
    input.checkinId,
  );
  if (checkinLookup.status === 'NOT_FOUND') {
    throw new AppError(404, 'NOT_FOUND', 'Catatan check-in tidak ditemukan.');
  }
  if (checkinLookup.status === 'NO_CHECKIN') {
    throw new AppError(
      409,
      'CHECKIN_REQUIRED',
      'Lakukan check-in terlebih dahulu sebelum menilai saran coping.',
    );
  }

  const trimmedNote =
    typeof input.note === 'string' && input.note.trim().length > 0
      ? input.note.trim()
      : null;
  const noteEnc = trimmedNote ? encryptField(trimmedNote) : null;

  const saved = await createCopingRatingRecord(userId, {
    suggestionKey: input.suggestionKey,
    checkinId: checkinLookup.checkin.id,
    moodBefore: checkinLookup.checkin.mood,
    moodAfter: input.moodAfter,
    noteEnc,
    localDateStr: todayLocalDate,
    now,
  });

  const ratings = await listCopingRatingsForUser(userId, { take: 100 });
  const unhelpfulStreak = countTrailingUnhelpfulStreak(ratings);
  const delta = saved.moodAfter - saved.moodBefore;

  const safety: SafetyFlag = trimmedNote
    ? await evaluateTextForSafety(userId, [trimmedNote], todayLocalDate, now)
    : { triggered: false };

  return {
    data: {
      id: saved.id,
      suggestionKey: saved.suggestionKey,
      checkinId: saved.checkinId,
      moodBefore: saved.moodBefore,
      moodAfter: saved.moodAfter,
      delta,
      improved: delta > 0,
      suggestAnother: delta <= 0,
      unhelpfulStreak,
      considerProfessionalHelp: unhelpfulStreak >= 3,
      localDate: saved.localDate.toISOString().slice(0, 10),
      createdAt: saved.createdAt.toISOString(),
    },
    safety,
  };
}

export async function getCopingStats(
  userId: string,
  timezone: string,
  query: GetCopingStatsQuery,
) {
  const days = query.days ?? 30;
  const todayStr = localDate(new Date(), timezone);
  const fromDateStr = shiftIsoDate(todayStr, -(days - 1));

  const catalog = loadCopingCatalog();
  const [windowRatings, recentRatingsForStreak] = await Promise.all([
    listCopingRatingsForUser(userId, { fromDateStr, toDateStr: todayStr }),
    listCopingRatingsForUser(userId, { take: 100 }),
  ]);

  return {
    days,
    from: fromDateStr,
    to: todayStr,
    ...computeCopingStats(windowRatings, recentRatingsForStreak, catalog),
  };
}
