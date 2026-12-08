import { Pause, Sparkles } from 'lucide-react';
import { I18N } from '../data/i18n';
import type { Language } from '../types/stroke';

interface ReduceMotionToggleProps {
  language: Language;
  reducedMotion: boolean;
  onToggle: () => void;
}

/**
 * Accessible toggle button for the in-app reduced-motion preference,
 * persisted alongside OS `prefers-reduced-motion`.
 */
export function ReduceMotionToggle({
  language,
  reducedMotion,
  onToggle,
}: ReduceMotionToggleProps) {
  const copy = I18N[language];

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={reducedMotion}
      aria-label={copy.theme.reduceMotionLabel}
      className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
    >
      {reducedMotion ? (
        <Pause className="h-5 w-5 shrink-0" aria-hidden="true" />
      ) : (
        <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
      )}
      <span>
        {reducedMotion ? copy.theme.reduceMotionOn : copy.theme.reduceMotionOff}
      </span>
    </button>
  );
}
