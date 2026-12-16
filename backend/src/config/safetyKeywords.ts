import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

export interface SafetyKeywordsCatalog {
  version: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  exclusions: readonly string[];
  phrases: readonly string[];
  patterns: readonly string[];
}

export const safetyKeywordsSchema = z.object({
  version: z.string().trim().min(1),
  reviewedBy: z.string().trim().min(1).nullable(),
  reviewedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal reviewedAt harus berformat YYYY-MM-DD.')
    .nullable(),
  exclusions: z.array(z.string().trim().min(2)).default([]),
  phrases: z.array(z.string().trim().min(2)).min(1),
  patterns: z.array(z.string().trim().min(2)).superRefine((patterns, ctx) => {
    for (const [index, pattern] of patterns.entries()) {
      try {
        new RegExp(pattern, 'i');
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index],
          message: `Pola regex safety-keywords tidak valid: ${pattern}`,
        });
      }
    }
  }),
});

let cachedKeywords: SafetyKeywordsCatalog | null = null;

/**
 * Memuat daftar kata kunci tanda bahaya khusus server (tidak pernah dikirim ke klien).
 */
export function loadSafetyKeywordsCatalog(): SafetyKeywordsCatalog {
  if (cachedKeywords) {
    return cachedKeywords;
  }

  const filePath = resolve(process.cwd(), 'content', 'safety-keywords.id.json');
  const rawJson = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
  const parsed = safetyKeywordsSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error(`Katalog safety-keywords.id.json tidak valid: ${parsed.error.message}`);
  }

  cachedKeywords = parsed.data;
  return cachedKeywords;
}
