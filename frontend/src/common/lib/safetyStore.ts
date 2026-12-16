export type SafetyReason =
  | 'STRESS_HIGH_DAILY'
  | 'WHO5_UNDER_50'
  | 'TEXT_MATCH'
  | 'STRESS_STREAK'
  | 'WHO5_LOW';

export type SafetyScreen = 'gentle' | 'crisis';

export interface SafetyPayload {
  triggered: boolean;
  tier?: 1 | 2;
  reasons?: SafetyReason[];
  screen?: SafetyScreen;
}

export interface SafetyState {
  active: SafetyPayload | null;
}

type Listener = () => void;

const listeners = new Set<Listener>();
let state: SafetyState = { active: null };

function emitChange(): void {
  listeners.forEach((listener) => listener());
}

export const safetyStore = {
  getSnapshot(): SafetyState {
    return state;
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  open(payload: SafetyPayload): void {
    if (!payload.triggered) return;
    const resolvedTier: 1 | 2 =
      payload.tier ?? (payload.screen === 'crisis' ? 2 : 1);
    const resolvedScreen: SafetyScreen =
      payload.screen ?? (resolvedTier === 2 ? 'crisis' : 'gentle');

    // Prioritaskan layar Tingkat 2 jika sedang atau baru terpicu bersamaan
    if (state.active?.tier === 2 && resolvedTier === 1) {
      return;
    }

    state = {
      active: {
        triggered: true,
        tier: resolvedTier,
        reasons: payload.reasons ?? [],
        screen: resolvedScreen,
      },
    };
    emitChange();
  },
  dismiss(): void {
    if (state.active === null) return;
    state = { active: null };
    emitChange();
  },
};
