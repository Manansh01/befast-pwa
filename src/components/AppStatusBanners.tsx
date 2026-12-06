import { Download, Moon, Sun, Vibrate, X } from 'lucide-react';
import { I18N } from '../data/i18n';
import type { Language } from '../types/stroke';

export type ThemePreference = 'light' | 'dark';

interface AppStatusBannersProps {
  language: Language;
  theme: ThemePreference;
  hapticsEnabled: boolean;
  hapticsSupported: boolean;
  canShowInstallBanner: boolean;
  showOfflineToast: boolean;
  onInstall: () => Promise<void>;
  onDismissInstall: () => void;
  onDismissOfflineToast: () => void;
  onToggleHaptics: () => void;
  onToggleTheme: () => void;
}

/**
 * Secondary footer region containing non-blocking PWA install prompt, offline
 * toast notification, and accessible haptics/theme preference toggles.
 */
export function AppStatusBanners({
  language,
  theme,
  hapticsEnabled,
  hapticsSupported,
  canShowInstallBanner,
  showOfflineToast,
  onInstall,
  onDismissInstall,
  onDismissOfflineToast,
  onToggleHaptics,
  onToggleTheme,
}: AppStatusBannersProps) {
  const copy = I18N[language];

  return (
    <>
      {canShowInstallBanner && (
        <aside
          aria-label={copy.pwa.installCta}
          className="rounded-[20px] border-2 border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)] p-4 flex flex-col gap-3"
        >
          <p className="text-[20px] font-semibold text-[var(--color-text)] m-0">
            {copy.pwa.installBannerText}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                void onInstall();
              }}
              className="flex-1 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-text)] px-4 py-2 text-[20px] font-bold text-[var(--color-surface)] cursor-pointer active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
            >
              <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{copy.pwa.installCta}</span>
            </button>
            <button
              type="button"
              onClick={onDismissInstall}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
            >
              <X className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{copy.pwa.dismissCta}</span>
            </button>
          </div>
        </aside>
      )}

      {showOfflineToast && (
        <div
          role="status"
          className="rounded-2xl border-2 border-[var(--color-calm)] bg-[var(--color-calm-soft)] px-4 py-3 flex items-center justify-between gap-3 text-[20px] font-semibold text-[var(--color-calm-text)] shadow-[var(--shadow-card)]"
        >
          <span>{copy.pwa.offlineReadyToast}</span>
          <button
            type="button"
            aria-label={copy.pwa.dismissCta}
            onClick={onDismissOfflineToast}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl border border-[var(--color-calm)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-bold text-[var(--color-calm-text)] cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
          >
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="pt-2 flex flex-wrap justify-end gap-3">
        {hapticsSupported && (
          <button
            type="button"
            onClick={onToggleHaptics}
            aria-pressed={hapticsEnabled}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
          >
            <Vibrate className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {hapticsEnabled ? copy.theme.hapticsOn : copy.theme.hapticsOff}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-pressed={theme === 'dark'}
          className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          {theme === 'dark' ? (
            <Sun className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <Moon className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <span>
            {theme === 'dark' ? copy.theme.toLight : copy.theme.toDark}
          </span>
        </button>
      </div>
    </>
  );
}
