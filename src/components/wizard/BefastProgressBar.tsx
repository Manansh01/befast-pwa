import { I18N } from '../../data/i18n';
import { BEFAST_DOMAINS } from '../../engine/triageEngine';
import type { Language } from '../../types/stroke';

interface BefastProgressBarProps {
  language: Language;
  currentStepIndex: number;
}

/**
 * Visual 5-segment BE-FAST progress strip hidden from screen readers
 * (the localized step indicator text suffices).
 */
export function BefastProgressBar({
  language,
  currentStepIndex,
}: BefastProgressBarProps) {
  const copy = I18N[language];

  return (
    <div aria-hidden="true" className="grid grid-cols-5 gap-2 w-full">
      {BEFAST_DOMAINS.map((domain, idx) => {
        const letter = copy.befast[domain].letter;
        const isCurrent = idx === currentStepIndex;
        const isDone = idx < currentStepIndex;

        const stateClasses = isCurrent
          ? 'progress-current border-[var(--color-emergency)] bg-[var(--color-emergency)] text-[var(--color-on-solid)] shadow-sm'
          : isDone
            ? 'progress-done border-[var(--color-calm)] bg-[var(--color-calm-soft)] text-[var(--color-calm-text)]'
            : 'border-[var(--color-border-subtle)] bg-[var(--color-surface)] text-[var(--color-text-muted)]';

        return (
          <div
            key={domain}
            className={`h-9 rounded-xl border flex items-center justify-center gap-1 text-[20px] font-bold leading-none ${stateClasses}`}
          >
            <span>{letter}</span>
            {isDone && (
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 10.5l4 4 8-8" />
              </svg>
            )}
          </div>
        );
      })}
    </div>
  );
}
