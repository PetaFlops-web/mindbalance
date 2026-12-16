export const MAX_DAILY_REMINDER_ATTEMPTS = 2;
export const DEFAULT_EMAIL_REMINDER_HOUR = 19;

export interface LocalDateAndHour {
  localDate: string;
  hour: number;
}

export interface ReminderNotificationState {
  status: string;
  attemptCount: number;
}

export interface DailyReminderEligibilityInput {
  isSample: boolean;
  consentOk: boolean;
  emailReminderEnabled: boolean;
  emailReminderHour: number;
  localHour: number;
  hasCheckinToday: boolean;
  existingNotification: ReminderNotificationState | null;
  maxAttempts?: number;
}

/**
 * Mengembalikan tanggal lokal (`YYYY-MM-DD`) dan jam lokal (`0..23`) untuk zona waktu pengguna.
 */
export function localDateAndHour(
  instant: Date | string | number,
  timezone = 'Asia/Jakarta',
): LocalDateAndHour {
  const date = instant instanceof Date ? instant : new Date(instant);
  if (!Number.isFinite(date.getTime())) {
    throw new Error('Instan waktu tidak valid untuk konversi localDateAndHour');
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  const rawHour = parts.find((p) => p.type === 'hour')?.value;

  if (!year || !month || !day || rawHour === undefined) {
    throw new Error(`Gagal memformat waktu lokal untuk zona ${timezone}`);
  }

  const parsedHour = Number(rawHour) % 24;
  return {
    localDate: `${year}-${month}-${day}`,
    hour: parsedHour,
  };
}

/**
 * Menentukan secara deterministik apakah pengguna layak dikirimi pengingat check-in hari ini.
 */
export function isEligibleForDailyCheckinReminder(
  input: DailyReminderEligibilityInput,
): boolean {
  if (input.isSample || !input.consentOk || !input.emailReminderEnabled) {
    return false;
  }
  if (input.localHour < input.emailReminderHour) {
    return false;
  }
  if (input.hasCheckinToday) {
    return false;
  }

  const maxAttempts = input.maxAttempts ?? MAX_DAILY_REMINDER_ATTEMPTS;
  if (input.existingNotification) {
    if (
      input.existingNotification.status === 'sent' ||
      input.existingNotification.status === 'pending'
    ) {
      return false;
    }
    if (input.existingNotification.attemptCount >= maxAttempts) {
      return false;
    }
  }

  return true;
}
