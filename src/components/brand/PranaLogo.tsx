import { memo } from 'react';

export type PranaLogoVariant = 'mark' | 'lockup';
export type PranaLogoSize = 'sm' | 'md' | 'lg' | 'xl';

export interface PranaLogoProps {
  variant?: PranaLogoVariant;
  size?: PranaLogoSize;
  animated?: boolean;
  /**
   * When animated=true, distinguishes the 2.0s cold showcase choreography
   * from a quick static/fade render (e.g. repeat launches or reduced motion).
   */
  animationMode?: 'full' | 'none';
  /**
   * Optional semantic heading level for the lockup title (`h1` on LaunchSplash,
   * `span` when used decoratively or beside another page `h1`).
   */
  headingAs?: 'h1' | 'span';
  headingId?: string;
  className?: string;
}

const MARK_SIZE_CLASSES: Record<PranaLogoSize, string> = {
  sm: 'h-10 w-12',
  md: 'h-14 w-[68px]',
  lg: 'h-24 w-[116px]',
  xl: 'h-28 w-[136px]',
};

const WORDMARK_SIZE_CLASSES: Record<
  PranaLogoSize,
  { title: string; subtitle: string; gap: string }
> = {
  sm: {
    title: 'text-[22px] tracking-[-0.025em]',
    subtitle: 'text-[10px] tracking-[0.16em]',
    gap: 'gap-2',
  },
  md: {
    title: 'text-[28px] tracking-[-0.025em]',
    subtitle: 'text-[11px] tracking-[0.17em]',
    gap: 'gap-3',
  },
  lg: {
    title: 'text-[36px] tracking-[-0.03em]',
    subtitle: 'text-[12px] tracking-[0.18em]',
    gap: 'gap-4',
  },
  xl: {
    title: 'text-[42px] tracking-[-0.03em]',
    subtitle: 'text-[13px] tracking-[0.19em]',
    gap: 'gap-4',
  },
};

/**
 * Pure inline SVG Prana 108 Heart-ECG emblem & lockup (< 4 KB).
 * Features uniform satin-crimson (#E02438) rounded-cap strokes, open lower-left
 * and lower-right heart terminals, integrated "108" heartbeat waveform, and
 * GPU-composited stroke-dashoffset animation classes for the 2.0s splash.
 */
export const PranaLogo = memo(function PranaLogo({
  variant = 'lockup',
  size = 'md',
  animated = false,
  animationMode = 'full',
  headingAs = 'span',
  headingId,
  className = '',
}: PranaLogoProps) {
  const isAnimated = animated && animationMode === 'full';
  const markSizeClass = MARK_SIZE_CLASSES[size];
  const wordmarkScale = WORDMARK_SIZE_CLASSES[size];

  const svgMark = (
    <svg
      viewBox="0 0 144 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${markSizeClass} shrink-0 overflow-visible ${
        isAnimated ? 'prana-emblem-pulse' : ''
      }`}
      aria-hidden="true"
    >
      <g
        stroke="var(--accent-crimson, #E02438)"
        strokeWidth="5.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {/* Left ECG lead + sharp "1" R-peak + S-nadir curving into "0" */}
        <path
          d="M 10 58 L 32 58 L 42 29 L 50 75 L 58 53"
          pathLength={100}
          className={isAnimated ? 'prana-stroke-ecg' : undefined}
        />

        {/* Integrated "0" oval */}
        <path
          d="M 58 53 C 58 44 62 40 67 40 C 72 40 76 45 76 53 C 76 62 72 67 67 67 C 62 67 58 62 58 53 Z"
          pathLength={100}
          className={isAnimated ? 'prana-stroke-zero' : undefined}
        />

        {/* Integrated "8" figure-eight */}
        <path
          d="M 91 52 C 84 51 83 40 91 40 C 99 40 98 51 91 52 C 82 53 82 67 91 67 C 100 67 100 53 91 52 Z"
          pathLength={100}
          className={isAnimated ? 'prana-stroke-eight' : undefined}
        />

        {/* Seamless right-tail sweep around upper-right heart lobe, center cleft, and open upper-left terminal */}
        <path
          d="M 98 63 C 110 64 121 55 122 39 C 123 23 109 15 95 15 C 83 15 76 23 73 29 C 70 23 63 15 51 15 C 35 15 21 26 24 48"
          pathLength={100}
          className={isAnimated ? 'prana-stroke-heart' : undefined}
        />

        {/* Matching open-terminal lower V-stroke */}
        <path
          d="M 32 69 L 73 104 L 109 73"
          pathLength={100}
          className={isAnimated ? 'prana-stroke-vee' : undefined}
        />
      </g>
    </svg>
  );

  if (variant === 'mark') {
    return (
      <span className={`inline-flex items-center justify-center ${className}`}>
        {svgMark}
      </span>
    );
  }

  const TitleTag = headingAs;

  return (
    <div
      className={`inline-flex flex-col items-center text-center select-none ${wordmarkScale.gap} ${className}`}
    >
      {svgMark}
      <div
        className={`flex flex-col items-center gap-1 ${
          isAnimated ? 'prana-wordmark-reveal' : ''
        }`}
      >
        <TitleTag
          id={headingId}
          className={`m-0 font-extrabold leading-none ${wordmarkScale.title}`}
        >
          <span className="text-[var(--text-primary)]">Prana</span>{' '}
          <span className="text-[var(--accent-crimson)]">108</span>
        </TitleTag>
        <p
          className={`m-0 font-semibold uppercase leading-tight text-[var(--text-secondary)] ${wordmarkScale.subtitle}`}
        >
          GOLDEN HOUR EMERGENCY CARE
        </p>
      </div>
    </div>
  );
});

PranaLogo.displayName = 'PranaLogo';
