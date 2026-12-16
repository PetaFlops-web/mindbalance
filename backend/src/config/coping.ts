import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { TRIGGER_CODES, type TriggerCategory } from './triggers.js';

export const COPING_TYPES = [
  'breathing',
  'grounding',
  'movement',
  'cognitive',
  'social',
  'digital',
] as const;

export type CopingType = (typeof COPING_TYPES)[number];

export interface CopingRange {
  min: number;
  max: number;
}

export interface CopingCatalogEntry {
  key: string;
  title: string;
  steps: readonly string[];
  durationSec: number;
  type: CopingType;
  triggers: readonly TriggerCategory[];
  stress: CopingRange;
  energy: CopingRange;
}

const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Format key saran coping harus slug huruf kecil.');

const copingEntrySchema = z.object({
  key: slugSchema,
  title: z.string().trim().min(1).max(120),
  steps: z.array(z.string().trim().min(1).max(240)).min(1).max(6),
  durationSec: z.number().int().min(15).max(1800),
  type: z.enum(COPING_TYPES),
  triggers: z
    .array(z.enum(TRIGGER_CODES))
    .min(1)
    .refine(
      (items) => new Set(items).size === items.length,
      'Daftar triggers dalam satu entri coping tidak boleh duplikat.',
    ),
  stress: z
    .object({
      min: z.number().int().min(1).max(10),
      max: z.number().int().min(1).max(10),
    })
    .refine((r) => r.min <= r.max, 'Rentang stress coping tidak valid (min > max).'),
  energy: z
    .object({
      min: z.number().int().min(1).max(5),
      max: z.number().int().min(1).max(5),
    })
    .refine((r) => r.min <= r.max, 'Rentang energy coping tidak valid (min > max).'),
});

const copingCatalogSchema = z
  .array(copingEntrySchema)
  .min(3)
  .refine(
    (entries) => new Set(entries.map((entry) => entry.key)).size === entries.length,
    'Setiap entri dalam katalog coping harus memiliki key yang unik.',
  );

let cachedCatalog: readonly CopingCatalogEntry[] | null = null;

/**
 * Memuat dan memvalidasi katalog saran coping dari `content/coping.json`.
 */
export function loadCopingCatalog(): readonly CopingCatalogEntry[] {
  if (cachedCatalog) {
    return cachedCatalog;
  }

  const filePath = resolve(process.cwd(), 'content', 'coping.json');
  const rawJson = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
  const parsed = copingCatalogSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error(`Katalog coping.json tidak valid: ${parsed.error.message}`);
  }

  cachedCatalog = parsed.data;
  return cachedCatalog;
}

export const copingKeySchema = slugSchema;
