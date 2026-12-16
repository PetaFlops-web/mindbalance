import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

export interface CalmingStepGroup {
  key: string;
  title: string;
  durationSec: number;
  steps: readonly string[];
}

export interface ProfessionalOption {
  key: string;
  label: string;
  description: string;
}

export interface HelpGuideContent {
  version: string;
  empatheticHeadline: string;
  reassuranceNote: string;
  trustedPersonPrompt: string;
  professionalOptions: readonly ProfessionalOption[];
  calmingSteps: readonly CalmingStepGroup[];
}

export const helpGuideSchema = z.object({
  version: z.string().trim().min(1),
  empatheticHeadline: z.string().trim().min(1).max(240),
  reassuranceNote: z.string().trim().min(1).max(320),
  trustedPersonPrompt: z.string().trim().min(1).max(320),
  professionalOptions: z
    .array(
      z.object({
        key: z
          .string()
          .trim()
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Format key opsi bantuan harus slug.'),
        label: z.string().trim().min(1).max(120),
        description: z.string().trim().min(1).max(280),
      }),
    )
    .min(1),
  calmingSteps: z
    .array(
      z.object({
        key: z
          .string()
          .trim()
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Format key langkah bantuan harus slug.'),
        title: z.string().trim().min(1).max(120),
        durationSec: z.number().int().min(15).max(1800),
        steps: z.array(z.string().trim().min(1).max(240)).min(1).max(6),
      }),
    )
    .min(1)
    .refine(
      (items) => new Set(items.map((item) => item.key)).size === items.length,
      'Key langkah bantuan pada help-guide.json harus unik.',
    ),
});

let cachedGuide: HelpGuideContent | null = null;

/**
 * Memuat panduan menenangkan diri publik dari `content/help-guide.json`.
 */
export function loadHelpGuideContent(): HelpGuideContent {
  if (cachedGuide) {
    return cachedGuide;
  }

  const filePath = resolve(process.cwd(), 'content', 'help-guide.json');
  const rawJson = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
  const parsed = helpGuideSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error(`Katalog help-guide.json tidak valid: ${parsed.error.message}`);
  }

  cachedGuide = parsed.data;
  return cachedGuide;
}
