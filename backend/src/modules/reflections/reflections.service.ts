import { localDate } from '../../engines/localDate.js';
import { encryptField } from '../../lib/crypto.js';
import { AppError } from '../../lib/httpResponse.js';
import type { SafetyFlag } from '../../types/http.js';
import { evaluateTextForSafety } from '../safety/safety.service.js';
import { upsertReflection } from './reflections.repository.js';
import type { UpsertReflectionInput } from './reflections.schema.js';
import type { ReflectionItem } from './reflections.types.js';

/**
 * Menyimpan refleksi terenkripsi (AES-256-GCM) per tanggal lokal WIB dan mengevaluasi
 * aturan TEXT_MATCH secara sinkron tanpa AI (maks 1x/hari).
 */
export async function saveReflection(
  userId: string,
  timezone: string,
  targetDateStr: string,
  input: UpsertReflectionInput,
): Promise<{ reflection: ReflectionItem; safety: SafetyFlag }> {
  const now = new Date();
  const todayLocalDate = localDate(now, timezone);

  if (targetDateStr > todayLocalDate) {
    throw new AppError(
      422,
      'VALIDATION_ERROR',
      'Tanggal refleksi tidak boleh berada di masa depan.',
      [{ path: 'date', issue: 'Tanggal melebihi hari ini.' }],
    );
  }

  const hardEnc = input.hard !== null ? encryptField(input.hard) : null;
  const goodEnc = input.good !== null ? encryptField(input.good) : null;

  const row = await upsertReflection(userId, targetDateStr, {
    hardEnc,
    goodEnc,
  });

  const safety = await evaluateTextForSafety(
    userId,
    [input.hard, input.good],
    todayLocalDate,
    now,
  );

  return {
    reflection: {
      id: row.id,
      localDate: row.localDate.toISOString().slice(0, 10),
      hard: input.hard,
      good: input.good,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
    safety,
  };
}
