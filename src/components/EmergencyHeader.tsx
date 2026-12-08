import { memo } from 'react';
import { PhoneCall } from 'lucide-react';
import { AMBULANCE_TEL_URI } from '../constants/app';
import { I18N } from '../data/i18n';
import type { Language } from '../types/stroke';

const LANGUAGES: readonly Language[] = ['en', 'hi', 'mr'];

interface EmergencyHeaderProps {
  language: Language;
  onLanguageChange: (nextLanguage: Language) => void;
}

/**
 * Translucent sticky emergency bar preserving unobstructed 108 calling and
 * pill-segmented 3-language switching across every screen from 320px upwards.
 */
export const EmergencyHeader = memo(function EmergencyHeader({
  language,
  onLanguageChange,
}: EmergencyHeaderProps) {
  const copy = I18N[language];

  return (
    <header className="safe-sticky-header glass-surface w-full border-b border-[var(--color-border-subtle)] px-3 pb-2.5 flex items-center justify-between gap-3">
      <a
        href={AMBULANCE_TEL_URI}
        aria-label={copy.call108Cta}
        className="animate-pulse-once flex-1 min-w-[48px] min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[var(--color-emergency)] px-3.5 py-2 text-[22px] font-bold leading-none text-[var(--color-on-solid)] no-underline shadow-sm whitespace-nowrap transition-transform active:scale-[0.98] active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
      >
        <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="min-[360px]:hidden">{copy.headerCall108Compact}</span>
        <span className="hidden min-[360px]:inline">
          {copy.headerCall108Cta}
        </span>
      </a>

      <nav
        aria-label={copy.wizard.languageGroupLabel}
        className="flex shrink-0 items-center gap-3 rounded-full bg-[var(--color-surface-muted)] p-1 border border-[var(--color-border-subtle)]"
      >
        {LANGUAGES.map((langCode) => {
          const isSelected = language === langCode;
          return (
            <button
              key={langCode}
              type="button"
              aria-label={copy.languageLabels[langCode]}
              aria-pressed={isSelected}
              onClick={() => onLanguageChange(langCode)}
              className={`min-h-[48px] min-w-[48px] rounded-full px-2.5 py-2 text-[20px] font-bold leading-none transition-all cursor-pointer whitespace-nowrap focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)] ${
                isSelected
                  ? 'bg-[var(--color-text)] text-[var(--color-surface)] shadow-sm'
                  : 'bg-transparent text-[var(--color-text)] hover:bg-[var(--color-surface)]/70'
              }`}
            >
              {copy.shortLanguageLabels[langCode]}
            </button>
          );
        })}
      </nav>
    </header>
  );
});
