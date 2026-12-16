import { memo } from 'react';
import { CreditCard, MapPin, PhoneCall } from 'lucide-react';
import { AMBULANCE_TEL_URI } from '../../constants/app';
import { PRANA_COPY } from '../../data/pranaCopy';
import type { Language } from '../../types/stroke';

export type ActiveDockTab = 'home' | 'passport' | 'ers' | 'triage';

export interface BottomDockProps {
  language: Language;
  activeTab: ActiveDockTab;
  onOpenPassport: () => void;
  onOpenHospitals: () => void;
}

/**
 * Detached frosted glass bottom navigation capsule anchoring QR Passport,
 * Capable ERs, and unobstructed Satin Crimson Call 108 in the lower thumb zone.
 */
export const BottomDock = memo(function BottomDock({
  language,
  activeTab,
  onOpenPassport,
  onOpenHospitals,
}: BottomDockProps) {
  const copy = PRANA_COPY[language];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(12px,env(safe-area-inset-bottom))] flex justify-center">
      <nav
        aria-label={copy.dock.navLabel}
        className="pointer-events-auto floating-dock-glass w-full max-w-md rounded-full border border-[var(--border-subtle)] p-1.5 flex items-center justify-between gap-3"
      >
        <button
          type="button"
          onClick={onOpenPassport}
          aria-pressed={activeTab === 'passport'}
          className={`flex-1 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-[14px] font-semibold leading-none transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-primary)] ${
            activeTab === 'passport'
              ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
              : 'bg-transparent text-[var(--text-primary)] hover:bg-[var(--color-surface-muted)]'
          }`}
        >
          <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.dock.passport}</span>
        </button>

        <button
          type="button"
          onClick={onOpenHospitals}
          aria-pressed={activeTab === 'ers'}
          className={`flex-1 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-[14px] font-semibold leading-none transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-primary)] ${
            activeTab === 'ers'
              ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
              : 'bg-transparent text-[var(--text-primary)] hover:bg-[var(--color-surface-muted)]'
          }`}
        >
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.dock.ers}</span>
        </button>

        <a
          href={AMBULANCE_TEL_URI}
          className="min-h-[48px] min-w-[48px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent-crimson)] px-4 py-2 text-[15px] font-bold leading-none text-white no-underline shadow-sm whitespace-nowrap transition-transform active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-primary)]"
        >
          <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.dock.call108}</span>
        </a>
      </nav>
    </div>
  );
});

BottomDock.displayName = 'BottomDock';
