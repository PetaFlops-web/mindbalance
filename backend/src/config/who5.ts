import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

export interface Who5Option {
  value: number;
  label: string;
}

export interface Who5Item {
  index: number;
  text: string;
}

export interface Who5Catalog {
  instrument: string;
  instrumentVersion: string;
  timeframePrompt: string;
  citation: string;
  translationDisclaimer: string;
  source: string;
  logoAllowed: boolean;
  options: readonly Who5Option[];
  items: readonly Who5Item[];
}

export const who5CatalogSchema = z.object({
  instrument: z.literal('who5'),
  instrumentVersion: z.string().trim().min(1),
  timeframePrompt: z.string().trim().min(1),
  citation: z.string().trim().min(1),
  translationDisclaimer: z.string().trim().min(1),
  source: z.string().trim().min(1),
  logoAllowed: z.literal(false),
  options: z
    .array(
      z.object({
        value: z.number().int().min(0).max(5),
        label: z.string().trim().min(1),
      }),
    )
    .length(6)
    .refine(
      (opts) => opts.every((opt, idx) => opt.value === idx),
      'Opsi WHO-5 harus berurutan 0..5.',
    ),
  items: z
    .array(
      z.object({
        index: z.number().int().min(1).max(5),
        text: z.string().trim().min(1),
      }),
    )
    .length(5)
    .refine(
      (items) => items.every((item, idx) => item.index === idx + 1),
      'Butir WHO-5 harus berurutan index 1..5.',
    ),
});

let cachedWho5: Who5Catalog | null = null;

/**
 * Memuat katalog instrumen WHO-5 versi Indonesia dari `content/who5.id.json`.
 */
export function loadWho5Catalog(): Who5Catalog {
  if (cachedWho5) {
    return cachedWho5;
  }

  const filePath = resolve(process.cwd(), 'content', 'who5.id.json');
  const rawJson = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
  const parsed = who5CatalogSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error(`Katalog who5.id.json tidak valid: ${parsed.error.message}`);
  }

  cachedWho5 = parsed.data;
  return cachedWho5;
}
