import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../constants/app';
import { readStorageItem, writeStorageItem } from '../utils/storage';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export interface UseReducedMotionPrefResult {
  reducedMotion: boolean;
  toggle: () => void;
}

function readExplicitReduceMotion(): boolean | null {
  const stored = readStorageItem(STORAGE_KEYS.reduceMotion);
  if (stored === 'true') {
    return true;
  }
  if (stored === 'false') {
    return false;
  }
  return null;
}

function readOsReducedMotion(): boolean {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      return window.matchMedia(REDUCED_MOTION_QUERY).matches;
    }
  } catch {
    // Ignore matchMedia failures in restricted webviews.
  }
  return false;
}

function readInitialReducedMotion(): boolean {
  const explicit = readExplicitReduceMotion();
  return explicit !== null ? explicit : readOsReducedMotion();
}

/**
 * Tracks reduced-motion preference across explicit user toggle (`localStorage`)
 * and OS `prefers-reduced-motion` media query, syncing `data-reduce-motion`
 * onto the root element cleanly.
 */
export function useReducedMotionPref(): UseReducedMotionPrefResult {
  const [reducedMotion, setReducedMotion] = useState<boolean>(
    readInitialReducedMotion,
  );

  useEffect(() => {
    try {
      document.documentElement.dataset.reduceMotion = reducedMotion
        ? 'true'
        : 'false';
    } catch {
      // Ignore DOM dataset update failures in restricted environments.
    }
  }, [reducedMotion]);

  useEffect(() => {
    let mediaQuery: MediaQueryList | null = null;
    try {
      if (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function'
      ) {
        mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
      }
    } catch {
      return undefined;
    }

    if (!mediaQuery) {
      return undefined;
    }

    const handleChange = (event: MediaQueryListEvent) => {
      if (readExplicitReduceMotion() === null) {
        setReducedMotion(event.matches);
      }
    };

    mediaQuery.addEventListener?.('change', handleChange);
    return () => {
      mediaQuery.removeEventListener?.('change', handleChange);
    };
  }, []);

  const toggle = useCallback(() => {
    setReducedMotion((prev) => {
      const next = !prev;
      writeStorageItem(STORAGE_KEYS.reduceMotion, next ? 'true' : 'false');
      return next;
    });
  }, []);

  return { reducedMotion, toggle };
}
