import { memo, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { TIMINGS_MS } from '../constants/app';
import { I18N } from '../data/i18n';
import type { Language } from '../types/stroke';
import { BrandLogo } from './brand/BrandLogo';

interface IntroSplashProps {
  language: Language;
  onComplete: () => void;
}

const FADE_EXIT_MS = 200;

/**
 * Centered animated brand reveal shown briefly (~1.05s) on app launch with a
 * smooth fade exit into Calm Home, while always remaining 1-tap skippable and
 * leaving the sticky 108 header unobstructed at top.
 */
export const IntroSplash = memo(function IntroSplash({
  language,
  onComplete,
}: IntroSplashProps) {
  const copy = I18N[language];
  const [isExiting, setIsExiting] = useState(false);
  const completedRef = useRef(false);

  useEffect(() => {
    let exitTimer: number | undefined;
    const stayTimer = window.setTimeout(() => {
      setIsExiting(true);
      exitTimer = window.setTimeout(() => {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
      }, FADE_EXIT_MS);
    }, TIMINGS_MS.introSplashMs);

    return () => {
      window.clearTimeout(stayTimer);
      if (exitTimer !== undefined) {
        window.clearTimeout(exitTimer);
      }
    };
  }, [onComplete]);

  const handleSkipNow = () => {
    if (completedRef.current) {
      return;
    }
    completedRef.current = true;
    onComplete();
  };

  return (
    <section
      aria-labelledby="intro-splash-title"
      className={`splash-canvas min-h-[calc(100dvh-110px)] w-full rounded-[24px] border border-[var(--color-border-subtle)] p-6 flex flex-col items-center justify-center text-center gap-6 shadow-[var(--shadow-card)] transition-all duration-200 ${
        isExiting ? 'opacity-0 scale-[0.985]' : 'opacity-100 scale-100'
      }`}
    >
      <div className="flex flex-col items-center gap-4">
        <BrandLogo variant="icon" size="lg" animated />

        <div className="animate-splash-rise flex flex-col items-center gap-2">
          <h1
            id="intro-splash-title"
            className="text-[30px] font-extrabold tracking-tight leading-tight text-[var(--color-text)] m-0"
          >
            {copy.appTitle}
          </h1>
          <p className="text-[20px] font-medium leading-snug text-[var(--color-brand-text)] m-0 max-w-xs">
            {copy.home.splashTagline}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleSkipNow}
        className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface)]/80 px-5 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer transition-colors hover:border-[var(--color-border)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
      >
        <span>{copy.home.skipIntroCta}</span>
        <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
      </button>
    </section>
  );
});
