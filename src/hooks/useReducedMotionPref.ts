import { useEffect, useState, useRef } from 'react';

/**
 * Reduce motion preference hook.
 *
 * Honors:
 *   1. OS-level `prefers-reduced-motion` media query
 *   2. In-app toggle persisted to `befast_reduce_motion` in localStorage
 *
 * The in-app toggle overrides the OS setting when explicitly set.
 * When null (no explicit toggle), the OS preference is used.
 */
export function useReducedMotionPref(): boolean {
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const preferReducedMotionRef = useRef<boolean | null>(null);

  // On mount, check OS preference + persisted in-app toggle
  useEffect(() => {
    // Check OS preference
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Check localStorage for explicit in-app toggle
    const stored =
      typeof window !== 'undefined'
        ? localStorage.getItem('befast_reduce_motion')
        : null;
    const explicitToggle =
      stored === 'true' ? true : stored === 'false' ? false : null;

    // If user has explicitly set the toggle, honor it;
    // otherwise fall back to OS preference
    const effective = explicitToggle !== null ? explicitToggle : mq.matches;

    setReducedMotion(effective);
    preferReducedMotionRef.current = effective;

    // Listen for OS preference changes (if no explicit toggle)
    const listener = (e: MediaQueryListEvent) => {
      if (explicitToggle === null) {
        setReducedMotion(e.matches);
      }
    };
    mq.addEventListener?.('change', listener);

    return () => {
      mq.removeEventListener?.('change', listener);
    };
  }, []);

  // Persist toggle changes when user interacts with the UI
  const setExplicit = (value: boolean) => {
    setReducedMotion(value);
    localStorage.setItem('befast_reduce_motion', value ? 'true' : 'false');
    preferReducedMotionRef.current = value;
  };

  // Public API: toggle the explicit preference
  const toggle = () => {
    setExplicit(!reducedMotion);
  };

  return { reducedMotion, toggle };
}
