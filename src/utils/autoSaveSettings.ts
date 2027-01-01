export const AUTO_SAVE_STORAGE_KEY = 'forestmind_auto_save_v1';

/**
 * Load auto-save preference from localStorage.
 * Defaults to `true` when unset, invalid, or storage is inaccessible.
 */
export function loadAutoSaveFromStorage(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_SAVE_STORAGE_KEY);
    if (raw === 'false') {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

/**
 * Persist auto-save preference to localStorage.
 */
export function saveAutoSaveToStorage(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_SAVE_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors (e.g. private mode quota)
  }
}
