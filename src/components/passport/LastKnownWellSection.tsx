import { Clock } from 'lucide-react';
import { I18N } from '../../data/i18n';
import type { Language } from '../../types/stroke';

type LastKnownWellKey =
  'within30Min' | 'min30To3Hr' | 'hr3To4Half' | 'over4HalfOrWakeUp' | 'unsure';

const LAST_KNOWN_WELL_KEYS: readonly LastKnownWellKey[] = [
  'within30Min',
  'min30To3Hr',
  'hr3To4Half',
  'over4HalfOrWakeUp',
  'unsure',
];

interface LastKnownWellSectionProps {
  language: Language;
  lastKnownWell: string;
  isSelectedTimestampSet: boolean;
  timerText: string;
  onSelect: (canonicalValue: string, selectedAt: Date) => void;
}

/**
 * Per-episode Last Known Well selector and live elapsed-time status chip.
 */
export function LastKnownWellSection({
  language,
  lastKnownWell,
  isSelectedTimestampSet,
  timerText,
  onSelect,
}: LastKnownWellSectionProps) {
  const copy = I18N[language];

  return (
    <div className="flex flex-col gap-3">
      <span className="text-[20px] font-bold text-[var(--color-text)]">
        {copy.lastKnownWell.label}
      </span>
      <p className="text-[20px] font-normal text-[var(--color-text-muted)] m-0">
        {copy.lastKnownWell.hint}
      </p>

      <div
        role="status"
        data-testid="lkw-timer-chip"
        className={`inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-[20px] font-semibold ${
          isSelectedTimestampSet
            ? 'border-[var(--color-emergency)] bg-[var(--color-emergency-soft)] text-[var(--color-emergency-text)]'
            : 'border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text)]'
        }`}
      >
        <Clock className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>{timerText}</span>
      </div>

      <div className="flex flex-col gap-3">
        {LAST_KNOWN_WELL_KEYS.map((optionKey) => {
          const canonicalValue = I18N.en.lastKnownWell.options[optionKey];
          const localizedLabel = copy.lastKnownWell.options[optionKey];
          const isSelected = lastKnownWell === canonicalValue;

          return (
            <button
              key={optionKey}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(canonicalValue, new Date())}
              className={`w-full min-h-[48px] min-w-[48px] rounded-2xl border px-4 py-3 text-left text-[20px] font-semibold leading-snug break-words cursor-pointer transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)] ${
                isSelected
                  ? 'border-[var(--color-emergency)] bg-[var(--color-emergency)] text-[var(--color-on-solid)] shadow-sm'
                  : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] text-[var(--color-text)] hover:border-[var(--color-border)]'
              }`}
            >
              {localizedLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
