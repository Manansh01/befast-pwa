import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEYS, TIMINGS_MS } from '../constants/app';
import {
  readStorageBooleanFlag,
  writeStorageBooleanFlag,
} from '../utils/storage';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isBeforeInstallPromptEvent(
  event: Event,
): event is BeforeInstallPromptEvent {
  return (
    'prompt' in event &&
    typeof (event as Partial<BeforeInstallPromptEvent>).prompt === 'function' &&
    'userChoice' in event
  );
}

export interface UsePwaLifecycleResult {
  canShowInstallBanner: boolean;
  showOfflineToast: boolean;
  triggerInstall: () => Promise<void>;
  dismissInstall: () => void;
  dismissOfflineToast: () => void;
}

/**
 * Coordinates the optional install prompt banner and one-time offline-ready
 * toast without ever delaying or gating the first BE-FAST wizard screen.
 */
export function usePwaLifecycle(
  isPastFirstStep: boolean,
  isUiVisible = true,
): UsePwaLifecycleResult {
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installDismissed, setInstallDismissed] = useState<boolean>(() =>
    readStorageBooleanFlag(STORAGE_KEYS.installDismissed),
  );
  const [showOfflineToast, setShowOfflineToast] = useState<boolean>(false);

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      if (isBeforeInstallPromptEvent(event)) {
        setInstallPromptEvent(event);
      }
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    };
  }, []);

  useEffect(() => {
    if (
      !isUiVisible ||
      readStorageBooleanFlag(STORAGE_KEYS.offlineToastShown) ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
      return;
    }
    let disposed = false;
    let dismissTimer: number | null = null;
    void navigator.serviceWorker.ready
      .then(() => {
        if (
          disposed ||
          readStorageBooleanFlag(STORAGE_KEYS.offlineToastShown)
        ) {
          return;
        }
        writeStorageBooleanFlag(STORAGE_KEYS.offlineToastShown);
        setShowOfflineToast(true);
        dismissTimer = window.setTimeout(() => {
          setShowOfflineToast(false);
        }, TIMINGS_MS.offlineToastAutoHide);
      })
      .catch(() => {
        // Ignore service-worker registration errors; core triage remains available.
      });
    return () => {
      disposed = true;
      if (dismissTimer !== null) {
        window.clearTimeout(dismissTimer);
      }
    };
  }, [isUiVisible]);

  const triggerInstall = useCallback(async () => {
    if (!installPromptEvent) {
      return;
    }
    try {
      await installPromptEvent.prompt();
      await installPromptEvent.userChoice;
    } catch {
      // Browser may reject dismissed or interrupted install prompts; mark handled.
    } finally {
      setInstallPromptEvent(null);
      setInstallDismissed(true);
      writeStorageBooleanFlag(STORAGE_KEYS.installDismissed);
    }
  }, [installPromptEvent]);

  const dismissInstall = useCallback(() => {
    setInstallDismissed(true);
    writeStorageBooleanFlag(STORAGE_KEYS.installDismissed);
  }, []);

  const dismissOfflineToast = useCallback(() => {
    setShowOfflineToast(false);
  }, []);

  const canShowInstallBanner =
    installPromptEvent !== null && !installDismissed && isPastFirstStep;

  return {
    canShowInstallBanner,
    showOfflineToast,
    triggerInstall,
    dismissInstall,
    dismissOfflineToast,
  };
}
