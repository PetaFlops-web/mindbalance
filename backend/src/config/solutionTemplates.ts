import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { TRIGGER_CODES, type TriggerCategory } from './triggers.js';

export interface SolutionTemplateItem {
  title: string;
  action: string;
  reason: string;
}

export interface SolutionTemplatesCatalog {
  version: string;
  byTrigger: Readonly<Record<TriggerCategory, readonly SolutionTemplateItem[]>>;
  lowEnergyFallback: SolutionTemplateItem;
  highStressFallback: SolutionTemplateItem;
  generalFallback: readonly SolutionTemplateItem[];
}

const solutionItemSchema = z.object({
  title: z.string().trim().min(5).max(120),
  action: z.string().trim().min(10).max(240),
  reason: z.string().trim().min(5).max(180),
});

export const solutionTemplatesCatalogSchema = z.object({
  version: z.string().trim().min(1),
  byTrigger: z.record(z.enum(TRIGGER_CODES), z.array(solutionItemSchema).min(1)),
  lowEnergyFallback: solutionItemSchema,
  highStressFallback: solutionItemSchema,
  generalFallback: z.array(solutionItemSchema).min(2),
});

let cachedCatalog: SolutionTemplatesCatalog | null = null;

/**
 * Memuat katalog templat solusi non-AI untuk cadangan Peran 2 (`content/solution-templates.id.json`).
 */
export function loadSolutionTemplatesCatalog(): SolutionTemplatesCatalog {
  if (cachedCatalog) {
    return cachedCatalog;
  }

  const filePath = resolve(process.cwd(), 'content', 'solution-templates.id.json');
  const rawJson = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
  const parsed = solutionTemplatesCatalogSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error(`Katalog solution-templates.id.json tidak valid: ${parsed.error.message}`);
  }

  for (const code of TRIGGER_CODES) {
    if (!parsed.data.byTrigger[code] || parsed.data.byTrigger[code].length === 0) {
      throw new Error(`Templat solusi untuk pemicu "${code}" wajib tersedia.`);
    }
  }

  cachedCatalog = parsed.data as SolutionTemplatesCatalog;
  return cachedCatalog;
}
