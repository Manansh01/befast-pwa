import { memo } from 'react';
import type { EmergencyCategory } from '../../types/emergency';

/**
 * Custom unified 1.8px rounded-cap clinical SVG icons matching <PranaLogo />
 * stroke geometry across all 4 emergency Bento cards.
 */
export const CategoryIcon = memo(function CategoryIcon({
  category,
}: {
  category: EmergencyCategory;
}) {
  if (category === 'neuro') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M9 10h.01M15 10h.01" />
        <path d="M8.5 15c1.5 1.2 4 1.2 6.5-.8" />
        <path d="M12 3v18" strokeDasharray="2 2" opacity="0.45" />
      </svg>
    );
  }

  if (category === 'cardiac') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" />
        <path d="M6 12h3l1.5-3 2 6 1.5-3h3" />
      </svg>
    );
  }

  if (category === 'airway') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M3 8h11a3 3 0 1 0-3-3" />
        <path d="M3 12h15a3 3 0 1 1-3 3" />
        <path d="M3 16h8a2.5 2.5 0 1 1-2.5 2.5" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
});

CategoryIcon.displayName = 'CategoryIcon';
