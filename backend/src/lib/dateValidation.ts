import { z } from 'zod';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Memvalidasi apakah string YYYY-MM-DD merupakan tanggal kalender Gregorian yang sah
 * (menolak tanggal tidak valid seperti 2026-02-30).
 */
export function isValidCalendarDate(dateStr: string): boolean {
  const match = DATE_PATTERN.exec(dateStr);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export const localDateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.')
  .refine(isValidCalendarDate, 'Tanggal kalender tidak valid.');
