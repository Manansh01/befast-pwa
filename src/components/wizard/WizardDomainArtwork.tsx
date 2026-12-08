import type { BefastDomain } from '../../types/stroke';

/** Inline vector icons representing each BE-FAST neurological check domain.
 * Supports optional motion classes: aurora-drift, breathe, shimmer.
 */
export function DomainIllustration({
  domain,
  className,
}: {
  domain: BefastDomain;
  className?: string;
}) {
  const common = {
    className: `h-9 w-9 text-[var(--color-emergency)] shrink-0 ${className || ''}`,
    viewBox: '0 0 36 36',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  switch (domain) {
    case 'balance':
      return (
        <svg {...common}>
          <path d="M18 6v22M10 28h16M7 13l11-4 11 4" />
          <path d="M7 13l-3 7h6l-3-7zM29 13l-3 7h6l-3-7z" />
        </svg>
      );
    case 'eyes':
      return (
        <svg {...common}>
          <path d="M4 18s5.5-8 14-8 14 8 14 8-5.5 8-14 8-14-8-14-8z" />
          <circle cx="18" cy="18" r="4" />
        </svg>
      );
    case 'face':
      return (
        <svg {...common}>
          <circle cx="18" cy="18" r="13" />
          <circle cx="13" cy="15" r="1.3" fill="currentColor" />
          <circle cx="23" cy="15" r="1.3" fill="currentColor" />
          <path d="M12 22c2 2.5 5 2.5 7 1.5 1.5-.8 3-2 4-1" />
        </svg>
      );
    case 'arm':
      return (
        <svg {...common}>
          <path d="M12 29V15l-4-4M12 15l4-5v9M24 29V13l4-3M24 17l-4-4" />
          <path d="M8 29h20" />
        </svg>
      );
    case 'speech':
      return (
        <svg {...common}>
          <path d="M6 10a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4H15l-6 5v-5H10a4 4 0 0 1-4-4V10z" />
          <path d="M12 14h12M12 19h8" />
        </svg>
      );
  }
}

/** Semantic response icon inside Yes / Not Sure / No cards. */
export function AnswerIcon({ kind }: { kind: 'yes' | 'unsure' | 'no' }) {
  const base = {
    className: 'h-6 w-6 shrink-0',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };
  if (kind === 'yes') {
    return (
      <svg {...base}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16h.01" />
      </svg>
    );
  }
  if (kind === 'unsure') {
    return (
      <svg {...base}>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 0 1 5 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01" />
      </svg>
    );
  }
  return (
    <svg {...base}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </svg>
  );
}
