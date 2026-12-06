import { HAPTIC_PATTERNS, STORAGE_KEYS } from '../constants/app';
import { readStorageItem, writeStorageItem } from './storage';

/** Returns true when the browser supports the Vibration API. */
export function isHapticsSupported(): boolean {
  try {
    return (
      typeof navigator !== 'undefined' &&
      'vibrate' in navigator &&
      typeof navigator.vibrate === 'function'
    );
  } catch {
    // Restricted webviews may throw on navigator property access.
    return false;
  }
}

function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    // Fallback to false if matchMedia is unavailable in headless contexts.
    return false;
  }
}

/** Reads the user's tactile vibration preference from localStorage (defaults to on). */
export function readStoredHapticsEnabled(): boolean {
  const stored = readStorageItem(STORAGE_KEYS.haptics);
  if (stored === 'off') {
    return false;
  }
  return true;
}

/** Saves the user's tactile vibration preference cleanly. */
export function writeStoredHapticsEnabled(enabled: boolean): void {
  writeStorageItem(STORAGE_KEYS.haptics, enabled ? 'on' : 'off');
}

function triggerPattern(pattern: number | number[], enabled: boolean): boolean {
  if (!enabled || prefersReducedMotion() || !isHapticsSupported()) {
    return false;
  }
  try {
    return navigator.vibrate(pattern);
  } catch {
    // Some Android browsers block vibrate before user activation; fail quietly.
    return false;
  }
}

/** Triggers a short tap pulse when answering a wizard step. */
export function vibrateTap(enabled: boolean): boolean {
  return triggerPattern(HAPTIC_PATTERNS.answerTapMs, enabled);
}

/** Triggers a distinct short pulse pattern when emergency escalation appears. */
export function vibrateEscalation(enabled: boolean): boolean {
  return triggerPattern(HAPTIC_PATTERNS.escalationSequence, enabled);
}
