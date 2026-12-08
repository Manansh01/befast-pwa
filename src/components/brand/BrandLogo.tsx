import { memo } from 'react';

type BrandLogoVariant = 'icon' | 'primary' | 'wordmark' | 'mono';

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  subtitle?: string;
  animated?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Theme-adaptive inline SVG Lifeline emblem + wordmark for BE-FAST Stroke Check.
 * Uses CSS tokens rather than static SVG image inks so dark and light modes
 * stay crisp with localized subtitle support.
 */
export const BrandLogo = memo(function BrandLogo({
  variant = 'icon',
  subtitle = 'Stroke Check',
  animated = false,
  size = 'md',
  className = '',
}: BrandLogoProps) {
  const tileSizeClass =
    size === 'lg'
      ? 'h-20 w-20 rounded-[24px]'
      : size === 'sm'
        ? 'h-10 w-10 rounded-xl'
        : 'h-12 w-12 rounded-2xl';
  const strokeClass = animated ? 'animate-lifeline-draw' : '';

  const markSvg = (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      className="h-[68%] w-[68%]"
      aria-hidden="true"
    >
      <path
        d="M4 54 L20 54 Q28 40 36 54 L43 74 L51 22 L59 54 Q70 38 80 54 L92 54"
        stroke="currentColor"
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={strokeClass}
      />
      <circle cx="51" cy="54" r="4.5" fill="currentColor" />
    </svg>
  );

  if (variant === 'mono') {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center text-[var(--color-brand-text)] ${tileSizeClass} ${className}`}
      >
        {markSvg}
      </span>
    );
  }

  const iconTile = (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-[var(--color-brand)] to-[var(--color-brand-strong)] text-[var(--color-on-solid)] shadow-[var(--shadow-card)] ${tileSizeClass}`}
    >
      {markSvg}
    </span>
  );

  if (variant === 'icon') {
    return <span className={`inline-flex ${className}`}>{iconTile}</span>;
  }

  return (
    <div
      aria-hidden="true"
      className={`inline-flex items-center gap-3 ${className}`}
    >
      {variant === 'primary' && iconTile}
      <div className="flex flex-col text-left leading-none">
        <span className="text-[24px] font-extrabold tracking-tight text-[var(--color-text)]">
          BE-FAST
        </span>
        <span className="text-[20px] font-medium text-[var(--color-text-muted)] mt-0.5">
          {subtitle}
        </span>
      </div>
    </div>
  );
});

BrandLogo.displayName = 'BrandLogo';
