import { useCallback } from 'react';

interface DocumentWithViewTransition {
  startViewTransition?: (updateCallback: () => void) => unknown;
}

function getNativeViewTransition():
  ((updateCallback: () => void) => unknown) | null {
  if (typeof document !== 'undefined') {
    const doc = document as Document & DocumentWithViewTransition;
    if (typeof doc.startViewTransition === 'function') {
      return (cb: () => void) => doc.startViewTransition?.(cb);
    }
  }
  return null;
}

export interface UseViewTransitionResult {
  isSupported: boolean;
  startTransition: (fn: () => void) => void;
}

/**
 * ViewTransition helper with CSS-class crossfade fallback when native
 * `startViewTransition` is unavailable or `reducedMotion` is enabled.
 */
export function useViewTransition(
  reducedMotion = false,
): UseViewTransitionResult {
  const isSupported = getNativeViewTransition() !== null;

  const startTransition = useCallback(
    (fn: () => void) => {
      if (reducedMotion) {
        fn();
        return;
      }

      const nativeStart = getNativeViewTransition();
      if (nativeStart) {
        try {
          nativeStart(fn);
          return;
        } catch {
          // Fall through to synchronous update if native transition throws.
        }
      }

      if (typeof document !== 'undefined') {
        const root = document.documentElement;
        root.classList.add('view-transition-fallback');
        fn();
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            root.classList.remove('view-transition-fallback');
          });
        } else {
          root.classList.remove('view-transition-fallback');
        }
        return;
      }

      fn();
    },
    [reducedMotion],
  );

  return { isSupported, startTransition };
}
