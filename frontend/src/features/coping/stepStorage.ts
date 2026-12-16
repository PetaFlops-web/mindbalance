const STORAGE_PREFIX = 'mb:coping-steps:';

export type CheckedStepsMap = Record<string, number[]>;

function isValidCheckedStepsMap(value: unknown): value is CheckedStepsMap {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  for (const entry of Object.values(value)) {
    if (!Array.isArray(entry) || entry.some((idx) => typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0)) {
      return false;
    }
  }
  return true;
}

/**
 * Membersihkan entri centangan sub-langkah coping dari hari-hari sebelumnya.
 */
export function pruneOldCopingSteps(activeLocalDate: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const activeKey = `${STORAGE_PREFIX}${activeLocalDate}`;
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX) && key !== activeKey) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Abaikan bila localStorage tidak tersedia (mis. mode privat)
  }
}

export function loadCheckedCopingSteps(activeLocalDate: string): CheckedStepsMap {
  try {
    if (typeof localStorage === 'undefined') return {};
    pruneOldCopingSteps(activeLocalDate);
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${activeLocalDate}`);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return isValidCheckedStepsMap(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCheckedCopingSteps(activeLocalDate: string, steps: CheckedStepsMap): void {
  try {
    if (typeof localStorage === 'undefined') return;
    pruneOldCopingSteps(activeLocalDate);
    localStorage.setItem(`${STORAGE_PREFIX}${activeLocalDate}`, JSON.stringify(steps));
  } catch {
    // Abaikan bila localStorage penuh atau diblokir
  }
}
