import { useSyncExternalStore } from 'react';

const REDUCE_MOTION_STORAGE_KEY = 'mb_reduce_motion';

type Listener = () => void;

const listeners = new Set<Listener>();

function readStoredReduceMotion(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(REDUCE_MOTION_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function applyReduceMotionClass(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('mb-reduce-motion', enabled);
}

let reduceMotionPref = readStoredReduceMotion();
applyReduceMotionClass(reduceMotionPref);

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

export const motionPrefStore = {
  getSnapshot(): boolean {
    return reduceMotionPref;
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  setReduceMotion(value: boolean): void {
    reduceMotionPref = value;
    applyReduceMotionClass(value);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(REDUCE_MOTION_STORAGE_KEY, value ? 'true' : 'false');
      } catch {
        // Ignore storage quota/privacy mode errors
      }
    }
    notify();
  },
  toggle(): boolean {
    const next = !reduceMotionPref;
    motionPrefStore.setReduceMotion(next);
    return next;
  },
};

export function useReduceMotionSetting(): boolean {
  return useSyncExternalStore(
    motionPrefStore.subscribe,
    motionPrefStore.getSnapshot,
    () => false,
  );
}

export function hasSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function shouldReduceMotion(userReduceMotion: boolean): boolean {
  return userReduceMotion || hasSystemReducedMotion();
}
