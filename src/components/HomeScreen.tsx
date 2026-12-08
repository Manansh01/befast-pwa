import { memo } from 'react';
import { BrandLogo } from '../components/brand/BrandLogo';
import { useReducedMotionPref } from '../hooks/useReducedMotionPref';

/** Always-on Calm Home screen shown on every app launch. */
export const HomeScreen = memo(function HomeScreen({
  _language,
  setLanguage,
  setTheme,
}: {
  _language: Language;
  setLanguage: (next: Language) => void;
  setTheme: (next: 'light' | 'dark') => void;
}) {
  const { reducedMotion, toggle } = useReducedMotionPref();
  const handleToggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <div
      className="min-h-dvh w-full bg-[var(--color-bg)] text-[var(--color-text)] overflow-x-clip"
    >
      <div className="max-w-md mx-auto p-4 pt-16">
        {/* Brand + language + theme + reduce-motion controls */}
        <div className="mb-6 flex flex-col sm:flex-row items-center gap-3">
          <BrandLogo variant="primary" width={120} height={40} />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className="rounded-xl bg-[var(--color-surface)] border border-[var(--color-border-subtle)] px-3 py-2 text-[14px] font-medium text-[var(--color-text)] hover:border-[var(--color-border)] transition-colors"
              aria-label="Switch language"
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className="rounded-xl bg-[var(--color-surface)] border border-[var(--color-border-subtle)] px-3 py-2 text-[14px] font-medium text-[var(--color-text)] hover:border-[var(--color-border)] transition-colors"
              aria-label="Switch language"
            >
              हिन्दी
            </button>
            <button
              type="button"
              onClick={() => setLanguage('mr')}
              className="rounded-xl bg-[var(--color-surface)] border border-[var(--color-border-subtle)] px-3 py-2 text-[14px] font-medium text-[var(--color-text)] hover:border-[var(--color-border)] transition-colors"
              aria-label="Switch language"
            >
              मराठी
            </button>
          </div>
          <ReduceMotionToggle />
          <button
            type="button"
            onClick={handleToggleTheme}
            className="rounded-xl bg-[var(--color-surface)] border border-[var(--color-border-subtle)] px-3 py-2 text-[14px] font-medium text-[var(--color-text)] hover:border-[var(--color-border)] transition-colors"
            aria-label="Toggle theme"
          >
            <span />
          </button>
        </div>

        {/* Hero: logo + headline */}
        <div className="text-center mb-8">
          <BrandLogo variant="icon" width={80} height={80} className="mx-auto mb-3" />
          <h1 className="text-3xl font-bold text-[var(--color-text)] leading-tight mb-2">
            In 60 seconds, know if it\'s a stroke.
          </h1>
          <p className="text-lg text-[var(--color-text-muted)] leading-relaxed">
            BE-FAST Stroke Check spots the signs fast.
          </p>
        </div>

        {/* Dominant CTA: Start check */}
        <div className="w-full max-w-md mb-6">
          <button
            type="button"
            onClick={() => {}}
            className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--color-brand)] bg-[var(--color-brand)] px-6 py-3 text-[22px] font-bold leading-tight text-[var(--color-on-solid)] shadow-[var(--shadow-card)] cursor-pointer active:scale-[0.98] active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] transition-transform"
          >
            <svg
              className="h-5 w-5 shrink-0 mr-2"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>Start 60-second check</span>
          </button>
        </div>

        {/* Trust chips */}
        <div className="flex flex-wrap gap-2 mb-6">
          <span
            className="inline-flex items-center rounded-xl px-3 py-1.5 text-[12px] font-semibold bg-[var(--color-brand)] text-[var(--color-on-solid)]"
          >
            <span aria-hidden="true" className="mr-1">🛡️</span>Offline
          </span>
          <span
            className="inline-flex items-center rounded-xl px-3 py-1.5 text-[12px] font-semibold bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border-subtle)]"
          >
            <span aria-hidden="true" className="mr-1">🔒</span>Private
          </span>
          <span
            className="inline-flex items-center rounded-xl px-3 py-1.5 text-[12px] font-semibold bg-[var(--color-brand)] text-[var(--color-on-solid)]"
          >
            <span aria-hidden="true" className="mr-1">🌐</span>3 languages
          </span>
        </div>

        {/* How it works: 3 steps */}
        <div className="space-y-3 text-center">
          {['check', 'decide', 'act'].map((step, i) => (
            <div
              key={i}
              className="flex items-center justify-center gap-2 opacity-100 transition-opacity"
            >
              <span className="w-8 h-8 rounded-full bg-[var(--color-brand)] text-[var(--color-on-solid)] text-xs font-bold">{i + 1}</span>
              <span className="text-[13px] font-medium">Check for BE-FAST signs</span>
            </div>
          ))}
        </div>

        {/* Learn the 5 signs */}
        <details className="mt-6">
          <summary
            className="cursor-pointer text-[14px] font-medium text-[var(--color-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
          >
            Learn the 5 BE-FAST signs
          </summary>
          <p className="text-[13px] text-[var(--color-text-muted)] my-3">
            Balance, Eyes, Face, Arm, Speech
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div>Balance</div>
            <div>Eyes</div>
            <div>Face</div>
            <div>Arm</div>
            <div>Speech</div>
          </div>
        </details>

        {/* Trust footer */}
        <p className="mt-6 text-[12px] text-[var(--color-text-muted)]">
          Not a diagnosis. <button
            className="underline text-[var(--color-brand)] hover:text-[var(--color-brand-strong)]"
          >
            Why trust this app?
          </button>.
        </p>
      </div>
    </div>
  );
});