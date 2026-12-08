import { useRef, useState } from 'react';
import { Download, SlidersHorizontal, X } from 'lucide-react';
import { I18N } from '../data/i18n';
import type { Language } from '../types/stroke';
import { PreferencesSheet } from './PreferencesSheet';

export type ThemePreference = 'light' | 'dark';

interface AppStatusBannersProps {
  language: Language;
  theme: ThemePreference;
  hapticsEnabled: boolean;
  hapticsSupported: boolean;
  reducedMotion: boolean;
  showHomeGuide: boolean;
  canShowInstallBanner: boolean;
  showOfflineToast: boolean;
  onInstall: () => Promise<void>;
  onDismissInstall: () => void;
  onDismissOfflineToast: () => void;
  onToggleHaptics: () => void;
  onToggleTheme: () => void;
  onToggleReducedMotion: () => void;
  onToggleHomeGuide: () => void;
}

/**
 * Secondary footer region containing non-blocking PWA install prompt, offline
 * toast notification, and a single sleek Preferences pill opening the unified settings sheet.
 */
export function AppStatusBanners({
  language,
  theme,
  hapticsEnabled,
  hapticsSupported,
  reducedMotion,
  showHomeGuide,
  canShowInstallBanner,
  showOfflineToast,
  onInstall,
  onDismissInstall,
  onDismissOfflineToast,
  onToggleHaptics,
  onToggleTheme,
  onToggleReducedMotion,
  onToggleHomeGuide,
}: AppStatusBannersProps) {
  const copy = I18N[language];
  const [isPrefsOpen, setIsPrefsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const handleClosePrefs = () => {
    setIsPrefsOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
      {canShowInstallBanner && (
        <aside
          aria-label={copy.pwa.installCta}
          className="clinical-card p-4 flex flex-col gap-3"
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
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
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
          className="rounded-2xl border border-[var(--color-calm)] bg-[var(--color-calm-soft)] px-4 py-3 flex items-center justify-between gap-3 text-[20px] font-semibold text-[var(--color-calm-text)] shadow-[var(--shadow-card)]"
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

      <div className="pt-1 flex justify-center">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsPrefsOpen(true)}
          aria-expanded={isPrefsOpen}
          className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2.5 rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-2 text-[20px] font-semibold text-[var(--color-text)] shadow-[var(--shadow-card)] cursor-pointer transition-colors hover:border-[var(--color-border)] active:scale-[0.98] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
        >
          <SlidersHorizontal className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{copy.theme.preferencesOpen}</span>
        </button>
      </div>

      {isPrefsOpen && (
        <PreferencesSheet
          language={language}
          theme={theme}
          hapticsEnabled={hapticsEnabled}
          hapticsSupported={hapticsSupported}
          reducedMotion={reducedMotion}
          showHomeGuide={showHomeGuide}
          onClose={handleClosePrefs}
          onToggleTheme={onToggleTheme}
          onToggleHaptics={onToggleHaptics}
          onToggleReducedMotion={onToggleReducedMotion}
          onToggleHomeGuide={onToggleHomeGuide}
        />
      )}
    </>
  );
}
