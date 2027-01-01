import { beforeEach, describe, expect, it } from 'vitest';
import {
  AUTO_SAVE_STORAGE_KEY,
  loadAutoSaveFromStorage,
  saveAutoSaveToStorage,
} from '../autoSaveSettings';

describe('autoSaveSettings', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('defaults to true when unset or invalid', () => {
    expect(loadAutoSaveFromStorage()).toBe(true);
    window.localStorage.setItem(AUTO_SAVE_STORAGE_KEY, 'invalid');
    expect(loadAutoSaveFromStorage()).toBe(true);
  });

  it('persists false and true values in localStorage', () => {
    saveAutoSaveToStorage(false);
    expect(window.localStorage.getItem(AUTO_SAVE_STORAGE_KEY)).toBe('false');
    expect(loadAutoSaveFromStorage()).toBe(false);

    saveAutoSaveToStorage(true);
    expect(window.localStorage.getItem(AUTO_SAVE_STORAGE_KEY)).toBe('true');
    expect(loadAutoSaveFromStorage()).toBe(true);
  });
});
