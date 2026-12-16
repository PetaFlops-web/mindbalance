import type { TriggerCategory } from '../../common/api/types';
import { generateClientId } from '../../common/lib/uuid';

const DRAFT_STORAGE_KEY = 'mb_checkin_draft_v1';

export interface CheckinDraft {
  clientId: string;
  mood: number;
  energy: number;
  stress: number;
  touchedMood: boolean;
  touchedEnergy: boolean;
  touchedStress: boolean;
  triggers: TriggerCategory[];
}

export function createFreshDraft(): CheckinDraft {
  return {
    clientId: generateClientId(),
    mood: 3,
    energy: 3,
    stress: 5,
    touchedMood: false,
    touchedEnergy: false,
    touchedStress: false,
    triggers: [],
  };
}

export function loadCheckinDraft(): CheckinDraft {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return createFreshDraft();
    const parsed = JSON.parse(raw) as Partial<CheckinDraft>;
    if (!parsed.clientId) return createFreshDraft();
    return {
      clientId: parsed.clientId,
      mood: typeof parsed.mood === 'number' ? parsed.mood : 3,
      energy: typeof parsed.energy === 'number' ? parsed.energy : 3,
      stress: typeof parsed.stress === 'number' ? parsed.stress : 5,
      touchedMood: Boolean(parsed.touchedMood),
      touchedEnergy: Boolean(parsed.touchedEnergy),
      touchedStress: Boolean(parsed.touchedStress),
      triggers: Array.isArray(parsed.triggers) ? parsed.triggers : [],
    };
  } catch {
    return createFreshDraft();
  }
}

export function saveCheckinDraft(draft: CheckinDraft): void {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Abaikan jika penyimpanan peramban tidak tersedia
  }
}

export function clearCheckinDraft(): void {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Abaikan
  }
}
