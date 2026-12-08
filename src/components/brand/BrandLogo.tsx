import { memo } from 'react';

type BrandLogoVariant = 'icon' | 'primary' | 'wordmark' | 'mono';

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  className?: string;
  width?: number | string;
  height?: number | string;
  color?: string;
}

/**
 * BE-FAST brand logo.
 *
 * - `icon`: lifeline mark on teal tile (app icon / favicon / small uses)
 * - `primary`: tile + wordmark + 108 badge (hero / marketing)
 * - `wordmark`: BE-FAST Stroke Check + 108 badge (no tile, wide uses)
 * - `mono`: lifeline mark only, currentColor (dark / light flexible)
 */
export const BrandLogo = memo(function BrandLogo({
  variant = 'icon',
  className,
  width,
  height,
  color,
}: BrandLogoProps) {
  const src = `/brand/logo-${variant}.svg`;

  return (
    <img
      src={src}
      alt=""
      aria-hidden={variant !== 'wordmark'}
      loading="eager"
      decoding="sync"
      style={
        {
          display: 'block',
          width: typeof width === 'number' ? `${width}px` : width,
          height: typeof height === 'number' ? `${height}px` : height,
          color,
        } as React.CSSProperties
      }
      className={className}
    />
  );
});

BrandLogo.displayName = 'BrandLogo';
