import { STORAGE_KEYS } from '../constants/app';

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return null;
    }
    return window.localStorage;
  } catch {
    // Private browsing or blocked storage API; degrade to memory-only behavior.
    return null;
  }
}

/**
 * Checks whether browser localStorage is readable and writable without throwing.
 */
export function isStorageAvailable(): boolean {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(STORAGE_KEYS.probe, '1');
    storage.removeItem(STORAGE_KEYS.probe);
    return true;
  } catch {
    // QuotaExceededError or SecurityError means persistence is disabled.
    return false;
  }
}

/**
 * Safely reads a string value from localStorage; returns null on failure.
 */
export function readStorageItem(key: string): string | null {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return null;
  }
  try {
    return storage.getItem(key);
  } catch {
    // Storage access can throw in restricted contexts; treat as missing.
    return null;
  }
}

/**
 * Safely writes a string value to localStorage; returns whether persistence succeeded.
 */
export function writeStorageItem(key: string, value: string): boolean {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    // Storage quota or permissions failed; app remains functional in memory.
    return false;
  }
}

/**
 * Safely deletes a key from localStorage, ignoring restricted-context errors.
 */
export function removeStorageItem(key: string): boolean {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return false;
  }
  try {
    storage.removeItem(key);
    return true;
  } catch {
    // Restricted storage contexts cannot mutate keys; ignore cleanly.
    return false;
  }
}

/** Reads a stored `'true'` boolean preference flag safely. */
export function readStorageBooleanFlag(key: string): boolean {
  return readStorageItem(key) === 'true';
}

/** Persists a `'true'` boolean preference flag safely. */
export function writeStorageBooleanFlag(key: string): boolean {
  return writeStorageItem(key, 'true');
}
