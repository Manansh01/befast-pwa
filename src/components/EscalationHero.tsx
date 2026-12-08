import type { RefObject } from 'react';
import { AlertTriangle, HelpCircle, PhoneCall } from 'lucide-react';
import { I18N } from '../data/i18n';
import type { TriageOutcome } from '../engine/triageEngine';
import type { BefastDomain, Language } from '../types/stroke';

interface EscalationHeroProps {
  language: Language;
  outcome: TriageOutcome;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

function formatDomainList(
  domains: readonly BefastDomain[],
  language: Language,
): string {
  const copy = I18N[language];
  return domains.map((domain) => copy.befast[domain].title).join(', ');
}

/**
 * High-contrast escalation summary card with primary 108 call action and
 * localized badges for positive and unsure BE-FAST findings.
 */
export function EscalationHero({
  language,
  outcome,
  headingRef,
}: EscalationHeroProps) {
  const copy = I18N[language];

  return (
    <div className="rounded-[22px] border border-[var(--color-emergency)]/45 bg-[var(--color-emergency-soft)] shadow-[var(--shadow-elevated)] p-4 flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="h-8 w-8 text-[var(--color-emergency)] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="flex flex-col gap-1">
          <h1
            id="escalate-screen-heading"
            ref={headingRef}
            tabIndex={-1}
            className="text-[24px] font-extrabold tracking-tight leading-tight text-[var(--color-emergency-text)] m-0 focus:outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
          >
            {copy.handoff.escalateTitle}
          </h1>
          <p className="text-[20px] font-semibold leading-snug text-[var(--color-text)] m-0">
            {copy.handoff.escalateSubtitle}
          </p>
        </div>
      </div>

      <a
        href={outcome.ambulanceTelUri}
        className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-3 rounded-2xl bg-[var(--color-emergency)] px-5 py-4 text-[22px] font-bold leading-tight text-[var(--color-on-solid)] no-underline shadow-[var(--shadow-card)] transition-transform active:scale-[0.985] active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
      >
        <PhoneCall className="h-6 w-6 shrink-0" aria-hidden="true" />
        <span>{copy.handoff.call108NowCta}</span>
      </a>

      <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3.5 text-[var(--color-text)] flex flex-col gap-2.5 text-[20px]">
        <p className="m-0 font-semibold text-[var(--color-text)]">
          {copy.handoff.reasonLabel}:{' '}
          <span className="font-normal">
            {outcome.reasonCode === 'POSITIVE_SIGN_DETECTED'
              ? copy.handoff.reasonPositive
              : copy.handoff.reasonUnsure}
          </span>
        </p>

        {outcome.positiveSigns.length > 0 && (
          <div className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-[var(--color-emergency-soft)] border border-[var(--color-emergency)]/35 px-3 py-1.5 text-[var(--color-emergency-text)] font-semibold">
            <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {copy.passport.positiveSigns}:{' '}
              <strong className="font-bold">
                {formatDomainList(outcome.positiveSigns, language)}
              </strong>
            </span>
          </div>
        )}

        {outcome.unsureSigns.length > 0 && (
          <div className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-[var(--color-unsure-soft)] border border-[var(--color-unsure)]/35 px-3 py-1.5 text-[var(--color-unsure-text)] font-semibold">
            <HelpCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {copy.passport.unsureSigns}:{' '}
              <strong className="font-bold">
                {formatDomainList(outcome.unsureSigns, language)}
              </strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
