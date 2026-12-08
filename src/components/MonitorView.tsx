import type { RefObject } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  PhoneCall,
  RotateCcw,
} from 'lucide-react';
import { I18N } from '../data/i18n';
import type { TriageOutcome } from '../engine/triageEngine';
import type { Language } from '../types/stroke';

interface MonitorViewProps {
  language: Language;
  outcome: TriageOutcome;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onStartOver: () => void;
}

/**
 * Calm monitoring screen when no immediate BE-FAST signs were reported,
 * while preserving unobstructed 108 ambulance calling if symptoms appear.
 */
export function MonitorView({
  language,
  outcome,
  headingRef,
  onStartOver,
}: MonitorViewProps) {
  const copy = I18N[language];

  return (
    <section
      aria-labelledby="monitor-screen-heading"
      className="w-full flex flex-col gap-4"
    >
      <p className="text-[22px] font-bold leading-tight text-[var(--color-text)] m-0">
        {copy.appTitle}
      </p>

      <div className="rounded-[22px] border border-[var(--color-calm)]/45 bg-[var(--color-calm-soft)] shadow-[var(--shadow-card)] p-4 flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="h-8 w-8 text-[var(--color-calm)] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <h1
              id="monitor-screen-heading"
              ref={headingRef}
              tabIndex={-1}
              className="text-[24px] font-extrabold tracking-tight leading-tight text-[var(--color-calm-text)] m-0 focus:outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
            >
              {copy.handoff.monitorTitle}
            </h1>
            <p className="text-[20px] font-normal leading-relaxed text-[var(--color-text)] m-0">
              {copy.handoff.monitorBody}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--color-emergency)]/40 bg-[var(--color-emergency-soft)] p-3 flex items-start gap-2.5 text-[20px] font-bold text-[var(--color-emergency-text)]">
          <AlertTriangle
            className="h-6 w-6 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{copy.emergencyBanner}</span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <a
          href={outcome.ambulanceTelUri}
          className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-3 rounded-2xl bg-[var(--color-emergency)] px-5 py-4 text-[22px] font-bold leading-tight text-[var(--color-on-solid)] no-underline shadow-[var(--shadow-card)] transition-transform active:scale-[0.985] active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          <PhoneCall className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>{copy.call108Cta}</span>
        </a>

        <button
          type="button"
          onClick={onStartOver}
          className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4 text-[22px] font-bold leading-tight text-[var(--color-text)] shadow-[var(--shadow-card)] cursor-pointer transition-colors hover:border-[var(--color-border)] active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          <RotateCcw className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>{copy.handoff.startOverCta}</span>
        </button>
      </div>
    </section>
  );
}
