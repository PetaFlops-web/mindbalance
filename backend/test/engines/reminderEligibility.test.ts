import { describe, expect, it } from 'vitest';
import {
  isEligibleForDailyCheckinReminder,
  localDateAndHour,
} from '../../src/engines/reminderEligibility.js';

describe('reminderEligibility engine', () => {
  it('localDateAndHour menghitung tanggal dan jam lokal WIB dengan tepat', () => {
    // 11:59 UTC = 18:59 WIB; 12:00 UTC = 19:00 WIB
    expect(localDateAndHour(new Date('2026-12-16T11:59:00.000Z'), 'Asia/Jakarta')).toEqual({
      localDate: '2026-12-16',
      hour: 18,
    });
    expect(localDateAndHour(new Date('2026-12-16T12:00:00.000Z'), 'Asia/Jakarta')).toEqual({
      localDate: '2026-12-16',
      hour: 19,
    });
    // 17:30 UTC = 00:30 WIB keesokan harinya
    expect(localDateAndHour(new Date('2026-12-16T17:30:00.000Z'), 'Asia/Jakarta')).toEqual({
      localDate: '2026-12-17',
      hour: 0,
    });
  });

  it('menentukan kelayakan kirim secara deterministik', () => {
    const base = {
      isSample: false,
      consentOk: true,
      emailReminderEnabled: true,
      emailReminderHour: 19,
      localHour: 19,
      hasCheckinToday: false,
      existingNotification: null,
    };

    expect(isEligibleForDailyCheckinReminder(base)).toBe(true);
    expect(isEligibleForDailyCheckinReminder({ ...base, localHour: 18 })).toBe(false);
    expect(isEligibleForDailyCheckinReminder({ ...base, localHour: 22 })).toBe(true);
    expect(isEligibleForDailyCheckinReminder({ ...base, hasCheckinToday: true })).toBe(false);
    expect(isEligibleForDailyCheckinReminder({ ...base, emailReminderEnabled: false })).toBe(false);
    expect(isEligibleForDailyCheckinReminder({ ...base, isSample: true })).toBe(false);
    expect(isEligibleForDailyCheckinReminder({ ...base, consentOk: false })).toBe(false);
    expect(
      isEligibleForDailyCheckinReminder({
        ...base,
        existingNotification: { status: 'sent', attemptCount: 1 },
      }),
    ).toBe(false);
    expect(
      isEligibleForDailyCheckinReminder({
        ...base,
        existingNotification: { status: 'pending', attemptCount: 1 },
      }),
    ).toBe(false);
    expect(
      isEligibleForDailyCheckinReminder({
        ...base,
        existingNotification: { status: 'failed', attemptCount: 1 },
      }),
    ).toBe(true);
    expect(
      isEligibleForDailyCheckinReminder({
        ...base,
        existingNotification: { status: 'failed', attemptCount: 2 },
      }),
    ).toBe(false);
  });
});
