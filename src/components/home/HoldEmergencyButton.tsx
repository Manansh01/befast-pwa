import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { HAPTIC_PATTERNS, TIMINGS_MS } from '../../constants/app';
import { PRANA_COPY } from '../../data/pranaCopy';
import type { Language } from '../../types/stroke';

export interface HoldEmergencyButtonProps {
  language: Language;
  hapticsEnabled: boolean;
  onTriggered: () => void;
}

const RING_RADIUS = 53;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function triggerTick(enabled: boolean): void {
  if (!enabled) {
    return;
  }
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate(HAPTIC_PATTERNS.holdTickMs);
    }
  } catch {
    // Ignore restricted pre-gesture vibrate exceptions.
  }
}

/**
 * Tactile 3-second Hold-to-Alert physical transducer matching Light & Dark mockups:
 * machined outer bezel, smooth radial SVG stroke progress, specular crimson dome,
 * tabular-nums countdown, and accidental-release safety reset.
 */
export const HoldEmergencyButton = memo(function HoldEmergencyButton({
  language,
  hapticsEnabled,
  onTriggered,
}: HoldEmergencyButtonProps) {
  const copy = PRANA_COPY[language].home;
  const [isHolding, setIsHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startMsRef = useRef<number>(0);
  const lastHapticStepRef = useRef<number>(-1);
  const firedRef = useRef<boolean>(false);

  const stopHold = useCallback((reset = true) => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsHolding(false);
    if (reset) {
      setProgress(0);
    }
    lastHapticStepRef.current = -1;
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const tickLoop = useCallback(() => {
    const elapsed = performance.now() - startMsRef.current;
    const ratio = Math.min(1, elapsed / TIMINGS_MS.holdEmergencyDurationMs);
    setProgress(ratio);

    const hapticStep = Math.floor(elapsed / 900);
    if (hapticStep > lastHapticStepRef.current && ratio < 1) {
      lastHapticStepRef.current = hapticStep;
      triggerTick(hapticsEnabled);
    }

    if (ratio >= 1) {
      if (!firedRef.current) {
        firedRef.current = true;
        try {
          if (hapticsEnabled && navigator.vibrate) {
            navigator.vibrate(HAPTIC_PATTERNS.escalationSequence);
          }
        } catch {
          // Ignore blocked vibrate calls.
        }
        stopHold(true);
        onTriggered();
      }
      return;
    }

    rafRef.current = window.requestAnimationFrame(tickLoop);
  }, [hapticsEnabled, onTriggered, stopHold]);

  const startHold = useCallback(() => {
    if (isHolding) {
      return;
    }
    firedRef.current = false;
    setIsHolding(true);
    startMsRef.current = performance.now();
    lastHapticStepRef.current = 0;
    triggerTick(hapticsEnabled);
    rafRef.current = window.requestAnimationFrame(tickLoop);
  }, [hapticsEnabled, isHolding, tickLoop]);

  const remainingSec = Math.max(
    0,
    (TIMINGS_MS.holdEmergencyDurationMs * (1 - progress)) / 1000,
  ).toFixed(1);
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div className="relative h-[122px] w-[122px] flex items-center justify-center">
        {/* Outer machined bezel & radial hold sweep */}
        <svg
          viewBox="0 0 122 122"
          className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="61"
            cy="61"
            r={RING_RADIUS}
            fill="none"
            stroke="var(--tint-crimson-bg)"
            strokeWidth="8"
          />
          <circle
            cx="61"
            cy="61"
            r={RING_RADIUS}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <circle
            cx="61"
            cy="61"
            r={RING_RADIUS}
            fill="none"
            stroke="var(--accent-crimson)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>

        {/* Physical Satin Crimson Dome */}
        <button
          type="button"
          aria-label={copy.holdPrompt}
          onPointerDown={(e) => {
            e.preventDefault();
            startHold();
          }}
          onPointerUp={() => stopHold(true)}
          onPointerLeave={() => stopHold(true)}
          onPointerCancel={() => stopHold(true)}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              startHold();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              stopHold(true);
            }
          }}
          className={`relative h-[96px] w-[96px] rounded-full border border-white/20 bg-gradient-to-b from-[#EE2E42] to-[#C8192C] text-white flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform duration-150 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[var(--text-primary)] ${
            isHolding
              ? 'scale-[0.96] shadow-[inset_0_2px_6px_rgba(0,0,0,0.28)]'
              : 'scale-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.26),0_10px_22px_rgba(224,36,56,0.26)]'
          }`}
        >
          <span className="font-mono-telemetry text-[11px] font-bold tracking-[0.14em] uppercase opacity-95">
            {isHolding ? `${remainingSec}s` : copy.holdIdleSub}
          </span>
          <span className="text-[13.5px] font-extrabold tracking-tight leading-none">
            {isHolding ? copy.holdActiveLabel : copy.holdTitle}
          </span>
        </button>
      </div>

      <p className="m-0 text-center text-[13px] font-medium text-[var(--text-secondary)]">
        {isHolding ? copy.holdCancelHint : copy.holdPrompt}
      </p>
    </div>
  );
});

HoldEmergencyButton.displayName = 'HoldEmergencyButton';
