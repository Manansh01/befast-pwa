import { useEffect } from 'react';

/**
 * Keeps the screen awake during active triage steps when the Wake Lock API
 * is available, failing silently when battery saver or permissions block it.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) {
      return;
    }

    let isDisposed = false;
    let wakeLockSentinel: WakeLockSentinel | null = null;

    const requestWakeLock = async () => {
      try {
        if (
          typeof navigator !== 'undefined' &&
          'wakeLock' in navigator &&
          navigator.wakeLock
        ) {
          const sentinel = await navigator.wakeLock.request('screen');
          if (isDisposed) {
            await sentinel.release();
          } else {
            wakeLockSentinel = sentinel;
          }
        }
      } catch {
        // Wake Lock is optional; fail silently on unsupported browsers or battery saver.
      }
    };

    void requestWakeLock();

    return () => {
      isDisposed = true;
      if (wakeLockSentinel) {
        void wakeLockSentinel.release().catch(() => {
          // Sentinel may already be released on visibility change.
        });
      }
    };
  }, [active]);
}
