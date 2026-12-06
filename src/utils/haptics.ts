export const HAPTICS_STORAGE_KEY = 'befast_haptics';

export function isHapticsSupported(): boolean {
  try {
    return (
      typeof navigator !== 'undefined' &&
      'vibrate' in navigator &&
      typeof navigator.vibrate === 'function'
    );
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

export function readStoredHapticsEnabled(): boolean {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      const stored = window.localStorage.getItem(HAPTICS_STORAGE_KEY);
      if (stored === 'off') {
        return false;
      }
      if (stored === 'on') {
        return true;
      }
    }
  } catch {
    // Ignore storage access failures.
  }
  return true;
}

export function writeStoredHapticsEnabled(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      window.localStorage.setItem(HAPTICS_STORAGE_KEY, enabled ? 'on' : 'off');
    }
  } catch {
    // Ignore storage access failures.
  }
}

function triggerPattern(pattern: number | number[], enabled: boolean): boolean {
  if (!enabled || prefersReducedMotion() || !isHapticsSupported()) {
    return false;
  }
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

export function vibrateTap(enabled: boolean): boolean {
  return triggerPattern(10, enabled);
}

export function vibrateEscalation(enabled: boolean): boolean {
  return triggerPattern([40, 40, 40], enabled);
}
