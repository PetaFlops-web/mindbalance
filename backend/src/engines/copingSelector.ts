import type { CopingCatalogEntry, CopingType } from '../config/coping.js';
import type { TriggerCategory } from '../config/triggers.js';

export const DEFAULT_COPING_SUGGESTION_LIMIT = 3;

export interface CopingSelectorInput {
  stress: number | null;
  energy: number | null;
  triggers: readonly TriggerCategory[];
  benefitScores?: Readonly<Record<string, number>>;
  recentShownKeys?: readonly string[];
  limit?: number;
}

export interface SelectedCopingSuggestion {
  key: string;
  title: string;
  steps: readonly string[];
  durationSec: number;
  type: CopingType;
  matchedTriggers: TriggerCategory[];
  score: number;
}

function clampBenefitScore(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(-1, Math.min(1, value));
}

function scoreEntry(
  entry: CopingCatalogEntry,
  triggerSet: ReadonlySet<TriggerCategory>,
  recentSet: ReadonlySet<string>,
  input: CopingSelectorInput,
): { matchedTriggers: TriggerCategory[]; score: number } {
  const matchedTriggers = entry.triggers.filter((trigger) => triggerSet.has(trigger));
  const triggerScore = 3 * matchedTriggers.length;

  const stressScore =
    input.stress !== null &&
    input.stress >= entry.stress.min &&
    input.stress <= entry.stress.max
      ? 2
      : 0;

  const energyScore =
    input.energy !== null &&
    input.energy >= entry.energy.min &&
    input.energy <= entry.energy.max
      ? 1
      : 0;

  const benefitScore = 2 * clampBenefitScore(input.benefitScores?.[entry.key]);
  const recentPenalty = recentSet.has(entry.key) ? 2 : 0;

  const total = Math.round((triggerScore + stressScore + energyScore + benefitScore - recentPenalty) * 100) / 100;

  return {
    matchedTriggers,
    score: total,
  };
}

/**
 * Memilih 2-3 saran coping secara deterministik tanpa AI berdasarkan bobot stres/energi/pemicu
 * dengan prioritas tipe berbeda bila memungkinkan.
 */
export function selectCopingSuggestions(
  catalog: readonly CopingCatalogEntry[],
  input: CopingSelectorInput,
): SelectedCopingSuggestion[] {
  if (catalog.length === 0) {
    return [];
  }

  const targetLimit = Math.max(
    1,
    Math.min(catalog.length, input.limit ?? DEFAULT_COPING_SUGGESTION_LIMIT),
  );
  const triggerSet = new Set<TriggerCategory>(input.triggers);
  const recentSet = new Set<string>(input.recentShownKeys ?? []);

  const ranked = catalog
    .map((entry, index) => {
      const { matchedTriggers, score } = scoreEntry(entry, triggerSet, recentSet, input);
      return {
        index,
        item: {
          key: entry.key,
          title: entry.title,
          steps: entry.steps,
          durationSec: entry.durationSec,
          type: entry.type,
          matchedTriggers,
          score,
        } satisfies SelectedCopingSuggestion,
      };
    })
    .sort((a, b) => {
      if (b.item.score !== a.item.score) {
        return b.item.score - a.item.score;
      }
      return a.index - b.index;
    });

  const picked: Array<{ index: number; item: SelectedCopingSuggestion }> = [];
  const usedTypes = new Set<CopingType>();
  const usedKeys = new Set<string>();

  for (const candidate of ranked) {
    if (picked.length >= targetLimit) {
      break;
    }
    if (!usedTypes.has(candidate.item.type)) {
      picked.push(candidate);
      usedTypes.add(candidate.item.type);
      usedKeys.add(candidate.item.key);
    }
  }

  if (picked.length < targetLimit) {
    for (const candidate of ranked) {
      if (picked.length >= targetLimit) {
        break;
      }
      if (!usedKeys.has(candidate.item.key)) {
        picked.push(candidate);
        usedKeys.add(candidate.item.key);
      }
    }
    picked.sort((a, b) => {
      if (b.item.score !== a.item.score) {
        return b.item.score - a.item.score;
      }
      return a.index - b.index;
    });
  }

  return picked.map((entry) => entry.item);
}
