import { memo, useState } from 'react';
import { Activity, AlertTriangle, Search, ShieldCheck, X } from 'lucide-react';
import { PRANA_COPY } from '../../data/pranaCopy';
import type { EmergencyCategory } from '../../types/emergency';
import type { Language } from '../../types/stroke';
import { PranaLogo } from '../brand/PranaLogo';
import { CategoryIcon } from './CategoryIcon';
import { HoldEmergencyButton } from './HoldEmergencyButton';

const CATEGORY_ORDER: readonly EmergencyCategory[] = [
  'neuro',
  'cardiac',
  'airway',
  'trauma',
];

const CATEGORY_WELL_CLASSES: Record<EmergencyCategory, string> = {
  neuro: 'bg-[var(--tint-teal-bg)] text-[var(--tint-teal-fg)]',
  cardiac: 'bg-[var(--tint-crimson-bg)] text-[var(--accent-crimson)]',
  airway:
    'bg-[#EFF6FF] text-[#2563EB] dark:bg-[#1E3A8A]/30 dark:text-[#60A5FA]',
  trauma: 'bg-[var(--color-unsure-soft)] text-[var(--accent-amber)]',
};

export interface PranaHomeProps {
  language: Language;
  hapticsEnabled: boolean;
  isOtpVerified: boolean;
  isTrainingDemo: boolean;
  preAlertActive: boolean;
  retractSecondsLeft: number | null;
  onHoldTriggered: () => void;
  onRetractPreAlert: () => void;
  onOpenOtpVerify: () => void;
  onCprBypass: () => void;
  onSelectCategory: (category: EmergencyCategory) => void;
  onSymptomSubmit: (query: string) => void;
}

/**
 * From-scratch Prana 108 Home screen combining Apple Health bento clarity
 * with crisis-ergonomic thumb-zone hierarchy: Hold-3s Transducer centerpiece,
 * CPR immediate bypass, symptom entry bar, and strictly 4 core categories.
 */
export const PranaHome = memo(function PranaHome({
  language,
  hapticsEnabled,
  isOtpVerified,
  isTrainingDemo,
  preAlertActive,
  retractSecondsLeft,
  onHoldTriggered,
  onRetractPreAlert,
  onOpenOtpVerify,
  onCprBypass,
  onSelectCategory,
  onSymptomSubmit,
}: PranaHomeProps) {
  const copy = PRANA_COPY[language];
  const [symptomText, setSymptomText] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = symptomText.trim();
    onSymptomSubmit(cleaned);
  };

  return (
    <section
      aria-labelledby="prana-home-title"
      className="animate-step-enter w-full flex flex-col gap-3 pb-1"
    >
      {/* Clean Editorial Brand Header */}
      <div className="flex flex-col items-center text-center gap-0.5">
        <div className="inline-flex items-center gap-2">
          <PranaLogo variant="mark" size="sm" />
          <h1
            id="prana-home-title"
            className="m-0 text-[24px] font-extrabold tracking-[-0.03em] leading-none"
          >
            <span className="text-[var(--text-primary)]">Prana</span>{' '}
            <span className="text-[var(--accent-crimson)]">108</span>
          </h1>
        </div>
        <p className="m-0 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
          {copy.brandSubtitle}
        </p>
      </div>

      {/* Active Hold-3s Pre-Alert Confirmation & 10s Retract Safety Window */}
      {preAlertActive && (
        <div
          role="status"
          className="clinical-card border-[var(--accent-crimson)]/40 bg-[var(--tint-crimson-bg)] p-4 flex flex-col gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="h-5 w-5 shrink-0 text-[var(--accent-crimson)] mt-0.5"
              aria-hidden="true"
            />
            <div className="flex-1">
              <p className="m-0 text-[16px] font-extrabold text-[var(--color-emergency-text)]">
                {copy.home.dispatchedBanner}
              </p>
              <p className="m-0 mt-0.5 text-[14px] text-[var(--text-primary)]">
                {isTrainingDemo
                  ? copy.home.demoDispatchedNote
                  : isOtpVerified
                    ? 'Pre-Alert logged & ER Desk notified.'
                    : copy.home.otpPromptNote}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {retractSecondsLeft !== null && retractSecondsLeft > 0 && (
              <button
                type="button"
                onClick={onRetractPreAlert}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[14px] font-bold text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {copy.home.retractCta} (
                  <span className="font-mono-telemetry">
                    {retractSecondsLeft}s
                  </span>
                  )
                </span>
              </button>
            )}

            {!isOtpVerified && !isTrainingDemo && (
              <button
                type="button"
                onClick={onOpenOtpVerify}
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--text-primary)] px-4 py-2 text-[14px] font-bold text-[var(--bg-surface)] cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{copy.home.verifyNowCta}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hero Centerpiece: Tactile Hold-3s Transducer + Instant CPR Bypass */}
      <div className="flex flex-col items-center gap-2">
        <HoldEmergencyButton
          language={language}
          hapticsEnabled={hapticsEnabled}
          onTriggered={onHoldTriggered}
        />

        <button
          type="button"
          onClick={onCprBypass}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full border border-[var(--accent-crimson)]/35 bg-[var(--tint-crimson-bg)] px-4 py-2 text-[14px] font-bold text-[var(--color-emergency-text)] cursor-pointer transition-transform active:scale-[0.98]"
        >
          <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.home.cprBypassCta}</span>
        </button>
      </div>

      {/* Recessed Conversational Symptom Entry Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 shadow-[var(--shadow-card)] focus-within:border-[var(--color-border)]"
      >
        <Search
          className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
        <label htmlFor="home-symptom-input" className="sr-only">
          {copy.home.symptomLabel}
        </label>
        <input
          id="home-symptom-input"
          type="text"
          value={symptomText}
          onChange={(e) => setSymptomText(e.target.value)}
          placeholder={copy.home.symptomPlaceholder}
          className="w-full min-h-[48px] bg-transparent border-0 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
        />
      </form>

      {/* 2x2 Clinical Bento Grid: Strictly 4 Core Emergency Categories */}
      <div
        className="grid grid-cols-2 gap-3"
        aria-label={copy.home.gridHeading}
      >
        {CATEGORY_ORDER.map((category) => {
          const tile = copy.home.categories[category];
          return (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              className="clinical-card min-h-[80px] px-2.5 py-2 flex flex-col items-start justify-between text-left gap-1.5 cursor-pointer transition-transform hover:border-[var(--color-border)] active:scale-[0.98] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-crimson)]"
            >
              <span
                className={`h-7 w-7 rounded-full inline-flex items-center justify-center shrink-0 ${CATEGORY_WELL_CLASSES[category]}`}
              >
                <CategoryIcon category={category} />
              </span>
              <div className="flex flex-col gap-0.5 min-w-0 w-full">
                <span className="text-[14px] font-bold leading-tight text-[var(--text-primary)]">
                  {tile.title}
                </span>
                <span className="text-[13px] font-medium leading-tight text-[var(--text-secondary)]">
                  {tile.subtitle}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
});

PranaHome.displayName = 'PranaHome';
