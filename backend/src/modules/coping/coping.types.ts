import type { CopingType } from '../../config/coping.js';
import type { TriggerCategory } from '../../config/triggers.js';
import type { SelectedCopingSuggestion } from '../../engines/copingSelector.js';

export type { CopingType, SelectedCopingSuggestion };

export interface CopingContextSnapshot {
  hasCheckin: boolean;
  checkinId: string | null;
  localDate: string | null;
  mood: number | null;
  energy: number | null;
  stress: number | null;
  stressHigh: boolean;
  energyLow: boolean;
  triggers: TriggerCategory[];
}

export interface CopingSuggestionsData {
  suggestions: SelectedCopingSuggestion[];
  context: CopingContextSnapshot;
  completedTodayKeys: string[];
}

export interface LatestCheckinForCoping {
  id: string;
  mood: number;
  energy: number;
  stress: number;
  localDate: Date;
  triggers: TriggerCategory[];
}

export interface CreatedCopingRatingData {
  id: string;
  suggestionKey: string;
  checkinId: string | null;
  moodBefore: number;
  moodAfter: number;
  delta: number;
  improved: boolean;
  suggestAnother: boolean;
  unhelpfulStreak: number;
  considerProfessionalHelp: boolean;
  localDate: string;
  createdAt: string;
}
