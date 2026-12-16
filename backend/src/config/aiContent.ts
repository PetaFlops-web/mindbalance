import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

export interface AiGuardContent {
  version: string;
  cautiousMarkers: readonly string[];
  bannedTerms: readonly string[];
  bannedPatterns: readonly string[];
}

export const aiGuardContentSchema = z.object({
  version: z.string().trim().min(1),
  cautiousMarkers: z.array(z.string().trim().min(2)).min(1),
  bannedTerms: z.array(z.string().trim().min(2)).min(1),
  bannedPatterns: z.array(z.string().trim().min(2)).superRefine((patterns, ctx) => {
    for (const [index, pattern] of patterns.entries()) {
      try {
        new RegExp(pattern, 'i');
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index],
          message: `Pola regex ai-banned-terms tidak valid: ${pattern}`,
        });
      }
    }
  }),
});

let cachedAiGuardContent: AiGuardContent | null = null;

/**
 * Memuat daftar penanda kehati-hatian & istilah terlarang AI dari content/ai-banned-terms.id.json.
 */
export function loadAiGuardContent(): AiGuardContent {
  if (cachedAiGuardContent) {
    return cachedAiGuardContent;
  }

  const filePath = resolve(process.cwd(), 'content', 'ai-banned-terms.id.json');
  const rawJson = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
  const parsed = aiGuardContentSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error(`Katalog ai-banned-terms.id.json tidak valid: ${parsed.error.message}`);
  }

  cachedAiGuardContent = parsed.data;
  return cachedAiGuardContent;
}
