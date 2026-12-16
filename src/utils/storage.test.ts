// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  isStorageAvailable,
  readStorageBooleanFlag,
  readStorageItem,
  removeStorageItem,
  writeStorageBooleanFlag,
  writeStorageItem,
} from './storage';

describe('safe storage helper', () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(
    window,
    'localStorage',
  );

  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        get length() {
          return store.size;
        },
        clear: () => store.clear(),
        getItem: (k: string) => (store.has(k) ? (store.get(k) ?? null) : null),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        removeItem: (k: string) => store.delete(k),
        setItem: (k: string, v: string) => store.set(k, v),
      },
    });
  });

  afterEach(() => {
    if (originalDescriptor) {
      Object.defineProperty(window, 'localStorage', originalDescriptor);
    }
  });

  it('reads, writes, flags, and removes keys safely', () => {
    expect(isStorageAvailable()).toBe(true);
    expect(writeStorageItem('test_k', 'v1')).toBe(true);
    expect(readStorageItem('test_k')).toBe('v1');
    expect(removeStorageItem('test_k')).toBe(true);
    expect(readStorageItem('test_k')).toBeNull();

    expect(readStorageBooleanFlag('flag_k')).toBe(false);
    expect(writeStorageBooleanFlag('flag_k')).toBe(true);
    expect(readStorageBooleanFlag('flag_k')).toBe(true);
  });

  it('degrades cleanly when localStorage methods throw', () => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => {
          throw new Error('denied');
        },
        setItem: () => {
          throw new Error('quota');
        },
        removeItem: () => {
          throw new Error('denied');
        },
      },
    });

    expect(isStorageAvailable()).toBe(false);
    expect(readStorageItem('x')).toBeNull();
    expect(writeStorageItem('x', '1')).toBe(false);
    expect(removeStorageItem('x')).toBe(false);
  });

  it('degrades cleanly when accessing window.localStorage getter throws', () => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('SecurityError');
      },
    });

    expect(isStorageAvailable()).toBe(false);
    expect(readStorageItem('x')).toBeNull();
    expect(writeStorageItem('x', '1')).toBe(false);
    expect(removeStorageItem('x')).toBe(false);
  });
});
