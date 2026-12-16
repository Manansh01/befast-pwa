import { memo } from 'react';
import { Settings, ShieldCheck } from 'lucide-react';
import { I18N } from '../../data/i18n';
import { PRANA_COPY } from '../../data/pranaCopy';
import type { Language } from '../../types/stroke';

export interface TopChromeProps {
  language: Language;
  cityLabel: string;
  isOfflineVerified: boolean;
  isOtpVerified: boolean;
  isTrainingDemo: boolean;
  onOpenSettings: () => void;
}

/**
 * Minimal architectural status bar displaying honest offline cache readiness
 * and a single frosted Gear+Language pill (replacing the bulky legacy header).
 */
export const TopChrome = memo(function TopChrome({
  language,
  cityLabel,
  isOfflineVerified,
  isOtpVerified,
  isTrainingDemo,
  onOpenSettings,
}: TopChromeProps) {
  const copy = PRANA_COPY[language];
  const shortLang = I18N[language].shortLanguageLabels[language];

  return (
    <header className="safe-sticky-header w-full px-4 pb-1 flex items-center justify-between gap-3">
      <div
        role="status"
        className="min-h-[40px] max-w-[65%] inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 shadow-[var(--shadow-card)]"
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full shrink-0 ${
            isTrainingDemo
              ? 'bg-[var(--accent-amber)]'
              : isOfflineVerified
                ? 'bg-[var(--accent-emerald)]'
                : 'bg-[var(--accent-amber)]'
          }`}
        />
        <span className="truncate text-[13px] font-semibold tracking-tight text-[var(--text-primary)]">
          {isTrainingDemo
            ? copy.topChrome.trainingMode
            : isOfflineVerified
              ? `${copy.topChrome.offlineReady} · ${cityLabel}`
              : `${copy.topChrome.offlineFallback} · ${cityLabel}`}
        </span>
      </div>

      <button
        type="button"
        onClick={onOpenSettings}
        aria-label={copy.topChrome.settingsLabel}
        className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-[14px] font-bold text-[var(--text-primary)] shadow-[var(--shadow-card)] cursor-pointer transition-transform hover:border-[var(--color-border)] active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-crimson)]"
      >
        <Settings
          className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
        <span>{shortLang}</span>
        {isOtpVerified && (
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]"
            aria-label={copy.topChrome.verifiedBadge}
          />
        )}
      </button>
    </header>
  );
});

TopChrome.displayName = 'TopChrome';
