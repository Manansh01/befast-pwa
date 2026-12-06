// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isHapticsSupported,
  readStoredHapticsEnabled,
  vibrateEscalation,
  vibrateTap,
  writeStoredHapticsEnabled,
} from './haptics';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('haptics utility', () => {
  const originalVibrate = navigator.vibrate;
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: createMemoryStorage(),
    });
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'vibrate', {
      writable: true,
      configurable: true,
      value: originalVibrate,
    });
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
  });

  it('feature-detects navigator.vibrate and triggers tap and escalation patterns', () => {
    const vibrateMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'vibrate', {
      writable: true,
      configurable: true,
      value: vibrateMock,
    });

    expect(isHapticsSupported()).toBe(true);
    expect(vibrateTap(true)).toBe(true);
    expect(vibrateMock).toHaveBeenCalledWith(10);

    expect(vibrateEscalation(true)).toBe(true);
    expect(vibrateMock).toHaveBeenCalledWith([40, 40, 40]);
  });

  it('does not vibrate when disabled or prefers-reduced-motion is set', () => {
    const vibrateMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'vibrate', {
      writable: true,
      configurable: true,
      value: vibrateMock,
    });

    expect(vibrateTap(false)).toBe(false);
    expect(vibrateMock).not.toHaveBeenCalled();

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
      })),
    });

    expect(vibrateEscalation(true)).toBe(false);
    expect(vibrateMock).not.toHaveBeenCalled();
  });

  it('catches errors when navigator.vibrate throws and persists toggle state', () => {
    Object.defineProperty(navigator, 'vibrate', {
      writable: true,
      configurable: true,
      value: vi.fn(() => {
        throw new Error('Blocked');
      }),
    });

    expect(vibrateTap(true)).toBe(false);
    expect(readStoredHapticsEnabled()).toBe(true);
    writeStoredHapticsEnabled(false);
    expect(readStoredHapticsEnabled()).toBe(false);
  });
});
