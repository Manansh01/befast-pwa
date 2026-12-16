import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, PhoneCall } from 'lucide-react';
import { AMBULANCE_TEL_URI, TIMINGS_MS } from '../../constants/app';
import { I18N } from '../../data/i18n';
import type { Language } from '../../types/stroke';
import { PranaLogo } from './PranaLogo';

export interface LaunchSplashProps {
  language: Language;
  reducedMotion?: boolean;
  hapticsEnabled?: boolean;
  onComplete: () => void;
}

type LaunchMode = 'showcase' | 'reduced';

export function isReplaySplashRequested(): boolean {
  try {
    if (typeof window === 'undefined') {
      return false;
    }
    return (
      new URLSearchParams(window.location.search).get('replaySplash') === '1'
    );
  } catch {
    return false;
  }
}

function resolveLaunchMode(
  reducedMotion: boolean,
  replayRequested: boolean,
): LaunchMode {
  if (replayRequested) {
    return 'showcase';
  }
  if (reducedMotion) {
    return 'reduced';
  }
  return 'showcase';
}

function triggerRPeakHaptic(enabled: boolean): void {
  if (!enabled) {
    return;
  }
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate(20);
    }
  } catch {
    // Ignore blocked pre-gesture vibrate calls on mobile browsers.
  }
}

/**
 * 7.5-second ECG-to-Heart-108 showcase shown on every launch (with repeat-skip
 * collapse intentionally removed), keeping unobstructed Call 108 and Skip controls
 * accessible from t = 0.
 */
export const LaunchSplash = memo(function LaunchSplash({
  language,
  reducedMotion = false,
  hapticsEnabled = true,
  onComplete,
}: LaunchSplashProps) {
  const copy = I18N[language];
  const [replayRequested] = useState<boolean>(isReplaySplashRequested);
  const [launchMode] = useState<LaunchMode>(() =>
    resolveLaunchMode(reducedMotion, replayRequested),
  );
  const [isExiting, setIsExiting] = useState(false);
  const completedRef = useRef(false);

  const finishSplash = useCallback(() => {
    if (completedRef.current) {
      return;
    }
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    const timers: number[] = [];

    if (launchMode === 'showcase') {
      timers.push(
        window.setTimeout(() => {
          triggerRPeakHaptic(hapticsEnabled);
        }, TIMINGS_MS.launchRPeakHapticMs),
      );
      timers.push(
        window.setTimeout(() => {
          setIsExiting(true);
        }, TIMINGS_MS.launchShowcaseHandoffStartMs),
      );
      timers.push(
        window.setTimeout(() => {
          finishSplash();
        }, TIMINGS_MS.launchShowcaseMs),
      );
    } else {
      timers.push(
        window.setTimeout(() => {
          setIsExiting(true);
        }, 16),
      );
      timers.push(
        window.setTimeout(() => {
          finishSplash();
        }, TIMINGS_MS.launchReducedMotionMs),
      );
    }

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [finishSplash, hapticsEnabled, launchMode]);

  const isShowcase = launchMode === 'showcase';
  const exitDurationClass =
    launchMode === 'showcase' ? 'duration-[600ms]' : 'duration-150';

  const exitTransformClass =
    launchMode === 'reduced'
      ? isExiting
        ? 'opacity-0'
        : 'opacity-100'
      : isExiting
        ? 'opacity-0 scale-[1.015]'
        : 'opacity-100 scale-100';

  return (
    <section
      aria-labelledby="launch-splash-title"
      data-launch-mode={launchMode}
      data-replay-splash={replayRequested ? 'true' : undefined}
      className={`splash-canvas fixed inset-0 z-50 h-dvh w-full flex flex-col items-center justify-between px-6 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] transition-[opacity,transform] ease-out will-change-[opacity,transform] ${exitDurationClass} ${exitTransformClass}`}
    >
      <div aria-hidden="true" className="h-12 w-full shrink-0" />

      <div className="flex flex-col items-center justify-center">
        <PranaLogo
          variant="lockup"
          size="lg"
          animated={isShowcase}
          animationMode={isShowcase ? 'full' : 'none'}
          headingAs="h1"
          headingId="launch-splash-title"
        />
      </div>

      <div className="w-full max-w-md flex flex-wrap items-center justify-center gap-3">
        <a
          href={AMBULANCE_TEL_URI}
          aria-label={copy.call108Cta}
          className="min-h-[52px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent-crimson)] px-6 py-3 text-[20px] font-bold leading-none text-white no-underline shadow-[var(--shadow-card)] transition-transform active:scale-[0.98] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-primary)]"
        >
          <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{copy.headerCall108Cta}</span>
        </a>

        <button
          type="button"
          onClick={finishSplash}
          aria-label={copy.home.skipIntroCta}
          className="min-h-[52px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 text-[18px] font-semibold leading-none text-[var(--text-primary)] shadow-[var(--shadow-card)] cursor-pointer transition-colors hover:border-[var(--color-border)] active:scale-[0.98] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-crimson)]"
        >
          <span>{copy.home.skipIntroCta}</span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
});

LaunchSplash.displayName = 'LaunchSplash';
