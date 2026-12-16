import type {
  SolutionTemplateItem,
  SolutionTemplatesCatalog,
} from '../config/solutionTemplates.js';
import type { TriggerCategory } from '../config/triggers.js';

export interface SolutionFallbackInput {
  catalog: SolutionTemplatesCatalog;
  triggers: readonly TriggerCategory[];
  stress: number | null;
  energy: number | null;
  limit?: number;
}

export interface InsightSolutionItem extends SolutionTemplateItem {
  source: 'ai' | 'template';
}

/**
 * Memilih 2-3 solusi praktis deterministik non-AI dari katalog templat
 * ketika hari check-in masih < 5 hari, AI tidak tersedia, atau kuota habis.
 */
export function selectFallbackSolutions(
  input: SolutionFallbackInput,
): InsightSolutionItem[] {
  const limit = Math.max(2, Math.min(3, input.limit ?? 3));
  const picked: InsightSolutionItem[] = [];
  const seenTitles = new Set<string>();

  const pushUnique = (item: SolutionTemplateItem | undefined) => {
    if (!item || picked.length >= limit || seenTitles.has(item.title)) {
      return;
    }
    seenTitles.add(item.title);
    picked.push({
      title: item.title,
      action: item.action,
      reason: item.reason,
      source: 'template',
    });
  };

  if (input.stress !== null && input.stress >= 8) {
    pushUnique(input.catalog.highStressFallback);
  }

  if (input.energy !== null && input.energy <= 2) {
    pushUnique(input.catalog.lowEnergyFallback);
  }

  for (const trigger of input.triggers) {
    const candidates = input.catalog.byTrigger[trigger];
    if (candidates && candidates.length > 0) {
      pushUnique(candidates[0]);
    }
  }

  for (const item of input.catalog.generalFallback) {
    pushUnique(item);
  }

  return picked.slice(0, limit);
}
