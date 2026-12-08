import { useReducedMotionPref } from '../hooks/useReducedMotionPref';

/** Toggle button for in-app reduce-motion preference. */
export function ReduceMotionToggle() {
  const { reducedMotion, toggle } = useReducedMotionPref();

  return (
    <button
      type="button"
      onClick={toggle}
      className="rounded-lg bg-[var(--color-surface)] border border-[var(--color-border-subtle)] px-3 py-2 text-[14px] font-medium text-[var(--color-text)] hover:border-[var(--color-border)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
      aria-pressed={reducedMotion}
      aria-label={reducedMotion ? 'Enable animations' : 'Reduce motion'}
    >
      {reducedMotion ? '🌙' : '☀️'} Motion
    </button>
  );
}
