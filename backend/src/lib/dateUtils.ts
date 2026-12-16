const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Mengonversi tanggal kalender lokal `YYYY-MM-DD` menjadi objek Date UTC `00:00:00.000Z` untuk Prisma `@db.Date`.
 */
export function toDbDate(localDateStr: string): Date {
  return new Date(`${localDateStr}T00:00:00.000Z`);
}

/**
 * Menggeser tanggal kalender `YYYY-MM-DD` sejumlah `offsetDays` hari.
 */
export function shiftIsoDate(localDateStr: string, offsetDays: number): string {
  const baseMs = Date.parse(`${localDateStr}T00:00:00.000Z`);
  return new Date(baseMs + offsetDays * MS_PER_DAY).toISOString().slice(0, 10);
}

/**
 * Membulatkan angka desimal hingga 2 angka di belakang koma.
 */
export function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}
