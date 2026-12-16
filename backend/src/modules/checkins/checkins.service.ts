import {
  computeDailyAverages,
  type DailyCheckinAverage,
  deriveCheckinContext,
  MAX_CHECKINS_PER_DAY,
} from '../../engines/checkinStats.js';
import { localDate } from '../../engines/localDate.js';
import { decryptField, encryptField } from '../../lib/crypto.js';
import { shiftIsoDate } from '../../lib/dateUtils.js';
import { AppError } from '../../lib/httpResponse.js';
import type { SafetyFlag } from '../../types/http.js';
import {
  evaluateAfterCheckin,
  evaluateTextForSafety,
} from '../safety/safety.service.js';
import {
  createCheckinTransaction,
  getLatestCheckinAndTodayCount,
  listCheckinsByDateRange,
  replaceCheckinTriggers,
} from './checkins.repository.js';
import type {
  CreateCheckinInput,
  ListCheckinsQuery,
  SetTriggersInput,
} from './checkins.schema.js';
import type { CheckinItem, CheckinRow, TriggerCategory } from './checkins.types.js';

const MAX_RANGE_DAYS = 90;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toCheckinItem(row: CheckinRow): CheckinItem {
  return {
    id: row.id,
    clientId: row.clientId,
    mood: row.mood,
    energy: row.energy,
    stress: row.stress,
    localDate: row.localDate.toISOString().slice(0, 10),
    seq: row.seq,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    context: deriveCheckinContext({ energy: row.energy, stress: row.stress }),
    triggers: row.triggers,
    otherContext: row.otherContextEnc ? decryptField(row.otherContextEnc) : null,
  };
}

export function getAuthContext(authUser?: { id: string; timezone: string }): { userId: string; timezone: string } {
  if (!authUser) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
  }
  return {
    userId: authUser.id,
    timezone: authUser.timezone,
  };
}


export async function createCheckin(
  userId: string,
  timezone: string,
  input: CreateCheckinInput,
): Promise<{
  created: boolean;
  data: CheckinItem & { todayCount: number; maxPerDay: number };
  safety: SafetyFlag;
}> {
  const now = new Date();
  const localDateStr = localDate(now, timezone);

  const txResult = await createCheckinTransaction(userId, {
    clientId: input.clientId,
    mood: input.mood,
    energy: input.energy,
    stress: input.stress,
    localDateStr,
    now,
  });

  const safety: SafetyFlag = txResult.created
    ? await evaluateAfterCheckin(userId, localDateStr, now)
    : { triggered: false };

  return {
    created: txResult.created,
    data: {
      ...toCheckinItem(txResult.checkin),
      todayCount: txResult.todayCount,
      maxPerDay: MAX_CHECKINS_PER_DAY,
    },
    safety,
  };
}

export async function getLatestCheckin(
  userId: string,
  timezone: string,
): Promise<{
  checkin: CheckinItem | null;
  todayCount: number;
  maxPerDay: number;
}> {
  const todayLocalDate = localDate(new Date(), timezone);
  const { latest, todayCount } = await getLatestCheckinAndTodayCount(
    userId,
    todayLocalDate,
  );

  return {
    checkin: latest ? toCheckinItem(latest) : null,
    todayCount,
    maxPerDay: MAX_CHECKINS_PER_DAY,
  };
}

export async function listCheckins(
  userId: string,
  timezone: string,
  query: ListCheckinsQuery,
): Promise<{
  items: CheckinItem[];
  dailyAverages: DailyCheckinAverage[];
}> {
  const todayStr = localDate(new Date(), timezone);
  const to = query.to ?? todayStr;
  const from = query.from ?? shiftIsoDate(to, -6);

  if (from > to) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Rentang tanggal tidak valid.', [
      { path: 'from', issue: 'Tanggal awal tidak boleh melebihi tanggal akhir.' },
    ]);
  }

  const spanDays =
    Math.round(
      (Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) /
        MS_PER_DAY,
    ) + 1;

  if (spanDays > MAX_RANGE_DAYS) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Rentang tanggal terlalu panjang.', [
      { path: 'to', issue: 'Rentang maksimal adalah 90 hari.' },
    ]);
  }

  const rows = await listCheckinsByDateRange(userId, from, to);
  const items = rows.map(toCheckinItem);
  const dailyAverages = computeDailyAverages(items);

  return {
    items,
    dailyAverages,
  };
}

export async function setCheckinTriggers(
  userId: string,
  timezone: string,
  checkinId: string,
  input: SetTriggersInput,
): Promise<{
  data: {
    checkinId: string;
    triggers: TriggerCategory[];
    otherContext: string | null;
  };
  safety: SafetyFlag;
}> {
  const hasOther = input.categories.includes('lainnya');
  const trimmedOther =
    hasOther && typeof input.otherContext === 'string' && input.otherContext.trim().length > 0
      ? input.otherContext.trim()
      : null;
  const otherContextEnc = trimmedOther ? encryptField(trimmedOther) : null;

  const saved = await replaceCheckinTriggers(
    userId,
    checkinId,
    input.categories,
    otherContextEnc,
  );
  if (!saved) {
    throw new AppError(404, 'NOT_FOUND', 'Catatan check-in tidak ditemukan.');
  }

  const now = new Date();
  const safety: SafetyFlag = trimmedOther
    ? await evaluateTextForSafety(userId, [trimmedOther], localDate(now, timezone), now)
    : { triggered: false };

  return {
    data: {
      checkinId,
      triggers: saved,
      otherContext: trimmedOther,
    },
    safety,
  };
}
