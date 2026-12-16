export const DEFAULT_TIMEZONE = 'Asia/Jakarta';

/**
 * Mengonversi instan waktu ke tanggal kalender lokal YYYY-MM-DD (bawaan Asia/Jakarta).
 * Konsisten dengan backend/src/engines/localDate.ts.
 */
export function localDate(
  instant: Date | string | number = new Date(),
  timezone: string = DEFAULT_TIMEZONE,
): string {
  const date: Date = instant instanceof Date ? instant : new Date(instant);
  if (!Number.isFinite(date.getTime())) {
    throw new Error('Instan waktu tidak valid untuk konversi localDate');
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error(`Gagal memformat tanggal lokal untuk zona ${timezone}`);
  }

  return `${year}-${month}-${day}`;
}

/**
 * Mengembalikan tanggal hari ini dalam zona WIB (YYYY-MM-DD).
 */
export function todayLocalDate(timezone: string = DEFAULT_TIMEZONE): string {
  return localDate(new Date(), timezone);
}

/**
 * Memformat YYYY-MM-DD menjadi label tanggal Indonesia yang ramah dibaca.
 */
export function formatDateId(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: DEFAULT_TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(utc);
}

/**
 * Memformat YYYY-MM-DD menjadi singkatan hari 3 huruf (SEN, SEL, RAB, ...).
 */
export function formatShortWeekdayId(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: DEFAULT_TIMEZONE,
    weekday: 'short',
  })
    .format(utc)
    .replace('.', '')
    .toUpperCase();
}

export function formatShortWeekdayMixedId(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const raw = new Intl.DateTimeFormat('id-ID', {
    timeZone: DEFAULT_TIMEZONE,
    weekday: 'short',
  })
    .format(utc)
    .replace('.', '');
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

export function formatFullWeekdayId(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: DEFAULT_TIMEZONE,
    weekday: 'long',
  }).format(utc);
}

export function getTimeGreetingPartId(timezone: string = DEFAULT_TIMEZONE): string {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: '2-digit',
    hour12: false,
  }).format(new Date());
  const hour = Number(hourStr);
  if (hour >= 4 && hour <= 10) return 'pagi';
  if (hour >= 11 && hour <= 14) return 'siang';
  if (hour >= 15 && hour <= 18) return 'sore';
  return 'malam';
}
