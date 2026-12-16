import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../constants/app';
import { readStorageItem, writeStorageItem } from '../utils/storage';

export type ThemeMode = 'light' | 'dark';

const THEME_META_COLORS: Record<ThemeMode, string> = {
  light: '#F7F8FA',
  dark: '#0B111A',
};

/**
 * Reads persisted theme preference, defaulting to Daylight Clinical ('light').
 */
export function readInitialTheme(): ThemeMode {
  const stored = readStorageItem(STORAGE_KEYS.theme);
  if (stored === 'dark' || stored === 'light') {
    return stored;
  }
  return 'light';
}

function syncDocumentTheme(theme: ThemeMode): void {
  try {
    document.documentElement.dataset.theme = theme;
    const themeColorMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    if (themeColorMeta) {
      themeColorMeta.content = THEME_META_COLORS[theme];
    }
  } catch {
    // Ignore DOM metadata issues in restricted test environments.
  }
}

export interface UseThemeResult {
  theme: ThemeMode;
  setTheme: (nextTheme: ThemeMode) => void;
  toggleTheme: () => void;
}

/**
 * Dual-theme controller supporting Daylight Clinical ('light', default) and
 * Matte Graphite ('dark'), synced to `data-theme` and `<meta name="theme-color">`.
 */
export function useTheme(): UseThemeResult {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);

  useEffect(() => {
    syncDocumentTheme(theme);
  }, [theme]);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
    writeStorageItem(STORAGE_KEYS.theme, nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      writeStorageItem(STORAGE_KEYS.theme, next);
      return next;
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}
