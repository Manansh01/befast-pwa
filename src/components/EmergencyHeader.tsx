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
 * Compact sticky top bar preserving unobstructed 108 ambulance calling and
 * 3-language switching across every viewport from 320px upwards.
 */
export const EmergencyHeader = memo(function EmergencyHeader({
  language,
  onLanguageChange,
}: EmergencyHeaderProps) {
  const copy = I18N[language];

  return (
    <header className="safe-sticky-header w-full bg-[var(--color-surface)] border-b border-[var(--color-border-subtle)] shadow-[var(--shadow-card)] px-2 min-[360px]:px-3 pb-2 flex items-center justify-between gap-3">
      <a
        href={AMBULANCE_TEL_URI}
        aria-label={copy.call108Cta}
        className="animate-pulse-once flex-1 min-w-[48px] min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--color-emergency)] px-3 py-2 text-[22px] font-bold leading-none text-[var(--color-on-solid)] no-underline shadow-sm whitespace-nowrap active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
      >
        <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="min-[360px]:hidden">{copy.headerCall108Compact}</span>
        <span className="hidden min-[360px]:inline">
          {copy.headerCall108Cta}
        </span>
      </a>

      <nav
        aria-label={copy.wizard.languageGroupLabel}
        className="flex shrink-0 items-center gap-3 rounded-2xl bg-[var(--color-surface-muted)] border border-[var(--color-border-subtle)] p-1"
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
              className={`min-h-[48px] min-w-[48px] rounded-xl border px-2 py-2 text-[20px] font-bold leading-none transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)] ${
                isSelected
                  ? 'border-[var(--color-text)] bg-[var(--color-text)] text-[var(--color-surface)] shadow-sm'
                  : 'border-transparent bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-border)]'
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
