import { memo, useState } from 'react';
import { ArrowRight, Globe, Lock, RotateCcw, ShieldCheck } from 'lucide-react';
import { I18N } from '../data/i18n';
import { BEFAST_DOMAINS } from '../engine/triageEngine';
import type { BefastDomain, Language } from '../types/stroke';
import { BrandLogo } from './brand/BrandLogo';

export interface HomeScreenProps {
  language: Language;
  pausedStepIndex?: number | undefined;
  onStartCheck: () => void;
  onStartFresh?: (() => void) | undefined;
}

/**
 * Calm editorial Home screen with frosted status cues, dominant directional CTA,
 * 3-step summary, and interactive B-E-F-A-S-T warning sign preview.
 */
export const HomeScreen = memo(function HomeScreen({
  language,
  pausedStepIndex = 0,
  onStartCheck,
  onStartFresh,
}: HomeScreenProps) {
  const [selectedDomain, setSelectedDomain] = useState<BefastDomain>('balance');
  const [showTrustInfo, setShowTrustInfo] = useState(false);

  const copy = I18N[language];
  const home = copy.home;
  const activeSign = copy.befast[selectedDomain];
  const isResumable = pausedStepIndex > 0;

  return (
    <section
      aria-labelledby="home-guide-heading"
      className="animate-step-enter flex flex-col gap-4 w-full"
    >
      <div className="clinical-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BrandLogo
            variant="primary"
            size="sm"
            subtitle={home.brandSubtitle}
          />
          {isResumable && (
            <span className="inline-flex items-center rounded-full bg-[var(--color-brand-soft)] px-3 py-1 text-[20px] font-semibold text-[var(--color-brand-text)]">
              {home.pausedStepNote
                .replace('{current}', String(pausedStepIndex + 1))
                .replace('{total}', String(BEFAST_DOMAINS.length))}
            </span>
          )}
        </div>

        {/* Hero headline */}
        <div className="flex flex-col gap-2">
          <h1
            id="home-guide-heading"
            className="text-[28px] font-extrabold tracking-tight text-[var(--color-text)] leading-tight m-0"
          >
            {home.headline}
          </h1>
          <p className="text-[20px] text-[var(--color-text-muted)] leading-snug m-0">
            {home.subheadline}
          </p>
        </div>

        {/* Dominant Hero CTA */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onStartCheck}
            className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-3 rounded-2xl bg-gradient-to-br from-[var(--color-brand)] to-[var(--color-brand-strong)] px-6 py-3.5 text-[22px] font-bold leading-tight text-[var(--color-on-solid)] shadow-[var(--shadow-elevated)] cursor-pointer transition-transform active:scale-[0.985] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
          >
            <span>
              {isResumable ? home.resumeCheckCta : home.startCheckCta}
            </span>
            <ArrowRight className="h-6 w-6 shrink-0" aria-hidden="true" />
          </button>

          {isResumable && onStartFresh && (
            <button
              type="button"
              onClick={onStartFresh}
              className="w-full min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
            >
              <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{home.startFreshCta}</span>
            </button>
          )}
        </div>

        {/* Quiet status pills (do not compete visually with primary CTA) */}
        <div className="flex flex-wrap gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--color-surface-muted)] px-3 py-1.5 text-[20px] font-medium text-[var(--color-text-muted)]">
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{home.offlineBadge}</span>
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--color-surface-muted)] px-3 py-1.5 text-[20px] font-medium text-[var(--color-text-muted)]">
            <Lock className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{home.privateBadge}</span>
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--color-surface-muted)] px-3 py-1.5 text-[20px] font-medium text-[var(--color-text-muted)]">
            <Globe className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{home.languagesBadge}</span>
          </span>
        </div>
      </div>

      {/* Concise 3-step visual flow */}
      <ol className="clinical-card p-3.5 grid grid-cols-3 gap-3 list-none m-0">
        {(
          [
            ['1', home.stepCheck],
            ['2', home.stepDecide],
            ['3', home.stepAct],
          ] as const
        ).map(([num, label]) => (
          <li
            key={num}
            className="flex flex-col items-center text-center gap-1 rounded-2xl bg-[var(--color-surface-muted)] px-2 py-2.5"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-brand-soft)] text-[20px] font-bold text-[var(--color-brand-text)]">
              {num}
            </span>
            <span className="text-[20px] font-semibold leading-tight text-[var(--color-text)]">
              {label}
            </span>
          </li>
        ))}
      </ol>

      {/* Interactive B-E-F-A-S-T warning signs bento card */}
      <div className="clinical-card p-4 flex flex-col gap-3">
        <p className="text-[20px] font-bold text-[var(--color-text)] m-0">
          {home.signsSectionTitle}
        </p>

        <div
          role="group"
          aria-label={home.signsGroupLabel}
          className="flex flex-wrap gap-3"
        >
          {BEFAST_DOMAINS.map((domain) => {
            const isSelected = domain === selectedDomain;
            const sign = copy.befast[domain];
            return (
              <button
                key={domain}
                type="button"
                aria-label={sign.title}
                aria-pressed={isSelected}
                onClick={() => setSelectedDomain(domain)}
                className={`flex-1 min-h-[48px] min-w-[48px] rounded-2xl px-3 py-2 text-[20px] font-bold transition-all cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                  isSelected
                    ? 'bg-[var(--color-brand)] text-[var(--color-on-solid)] shadow-sm'
                    : 'bg-[var(--color-surface-muted)] text-[var(--color-text)] hover:bg-[var(--color-brand-soft)]'
                }`}
              >
                {sign.letter}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl bg-[var(--color-surface-muted)] p-3.5 flex flex-col gap-1">
          <p className="text-[20px] font-bold text-[var(--color-brand-text)] m-0">
            {activeSign.letter} — {activeSign.title}
          </p>
          <p className="text-[20px] font-normal leading-snug text-[var(--color-text)] m-0">
            {activeSign.instruction}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[20px] text-[var(--color-text-muted)]">
          <span>{home.notDiagnosis}</span>
          <button
            type="button"
            aria-expanded={showTrustInfo}
            onClick={() => setShowTrustInfo((prev) => !prev)}
            className="min-h-[48px] min-w-[48px] inline-flex items-center underline text-[20px] font-semibold text-[var(--color-brand-text)] hover:text-[var(--color-brand-strong)] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
          >
            {home.whyTrust}
          </button>
        </div>

        {showTrustInfo && (
          <p className="m-0 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] p-3 text-[20px] leading-snug text-[var(--color-text)]">
            {home.whyTrustBody}
          </p>
        )}
      </div>
    </section>
  );
});
