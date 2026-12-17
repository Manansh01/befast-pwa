import { Suspense, lazy, useEffect, useState, type RefObject } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  MapPin,
  PhoneCall,
  QrCode,
  RotateCcw,
  Share2,
} from 'lucide-react';
import { AMBULANCE_TEL_URI, INDIA_HELPLINES } from '../../constants/app';
import { I18N } from '../../data/i18n';
import { M4_COPY } from '../../data/m4Copy';
import { TRIAGE_UI_COPY } from '../../data/triageContent';
import type { RankedHospital } from '../../engine/hospitalRanker';
import type { TriageOutcome } from '../../engine/triageEngine';
import type {
  AgeGroup,
  ClinicalTriageVector,
  CoachMode,
} from '../../types/emergency';
import type {
  CapableHospitalResult,
  EmergencyHospital,
} from '../../types/hospital';
import type { MedicalProfile } from '../../types/passport';
import type { Language } from '../../types/stroke';
import { copyTextToClipboard } from '../../utils/clipboard';
import { buildSafeWhatsAppUrl } from '../../utils/passport';
import { HospitalFinder } from '../HospitalFinder';

const LazyStrokePassportCard = lazy(() =>
  import('../StrokePassportCard').then((module) => ({
    default: module.StrokePassportCard,
  })),
);

export interface EmergencyEscalationViewProps {
  language: Language;
  ageGroup: AgeGroup;
  vector: ClinicalTriageVector;
  legacyOutcome: TriageOutcome;
  headingRef: RefObject<HTMLHeadingElement | null>;
  triageEpisodeId: number;
  topHospital: RankedHospital | CapableHospitalResult | undefined;
  medicalProfile?: MedicalProfile | undefined;
  hospitalsData?: readonly EmergencyHospital[] | undefined;
  isOtpVerified?: boolean | undefined;
  onOpenOtp?: (() => void) | undefined;
  onHospitalAdded?: ((hospital: EmergencyHospital) => void) | undefined;
  onCityDistrictActive?: ((districtCode: string) => void) | undefined;
  onTopHospitalChange: (
    hospital: RankedHospital | CapableHospitalResult | undefined,
  ) => void;
  onLaunchCoach: (coach: Exclude<CoachMode, 'none'>) => void;
  onAnnounce: (msg: string) => void;
  onStartOver: () => void;
}

function formatElapsedMmSs(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Multi-category Emergency Escalation & Conservative Monitor screen driven by
 * PCDM ClinicalTriageVector, featuring SBAR summary, STOP guardrails, the
 * 3-minute deterioration loop -> CPR switch, GH-CWR Hospital Finder, and Passport.
 */
export function EmergencyEscalationView({
  language,
  ageGroup,
  vector,
  legacyOutcome,
  headingRef,
  triageEpisodeId,
  topHospital,
  medicalProfile,
  hospitalsData,
  isOtpVerified,
  onOpenOtp,
  onHospitalAdded,
  onCityDistrictActive,
  onTopHospitalChange,
  onLaunchCoach,
  onAnnounce,
  onStartOver,
}: EmergencyEscalationViewProps) {
  const ui = TRIAGE_UI_COPY[language];
  const commonCopy = I18N[language];
  const escCopy = ui.escalation;
  const m4Esc = M4_COPY[language].escalationM4;

  const isEscalate = vector.severity === 'EMERGENCY_ESCALATE';
  const [crisisSeconds, setCrisisSeconds] = useState(0);
  const [scriptCopied, setScriptCopied] = useState(false);

  useEffect(() => {
    if (!isEscalate) return;
    const id = window.setInterval(() => {
      setCrisisSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isEscalate]);

  const threeMinutePromptDue = crisisSeconds >= 180 && crisisSeconds % 180 < 30;

  if (!isEscalate) {
    return (
      <section
        aria-labelledby="monitor-screen-heading"
        className="w-full flex flex-col gap-4"
      >
        <div className="clinical-card p-5 flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="h-7 w-7 text-[var(--accent-emerald)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <span className="self-start rounded-full bg-[var(--tint-teal-bg)] px-3 py-1 text-[12px] font-bold uppercase tracking-wider text-[var(--tint-teal-fg)]">
                {escCopy.tiers.OBSERVE_CONSERVATIVE}
              </span>
              <h1
                id="monitor-screen-heading"
                ref={headingRef}
                tabIndex={-1}
                className="m-0 text-[22px] font-extrabold text-[var(--text-primary)] focus:outline-none"
              >
                {escCopy.monitorTitle}
              </h1>
            </div>
          </div>

          <p className="m-0 text-[16px] leading-relaxed text-[var(--text-secondary)]">
            {escCopy.monitorBody}
          </p>

          <a
            href={AMBULANCE_TEL_URI}
            className="w-full min-h-[54px] inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent-crimson)] px-5 py-3 text-[19px] font-bold text-white no-underline"
          >
            <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{commonCopy.call108Cta}</span>
          </a>

          <button
            type="button"
            onClick={onStartOver}
            className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[17px] font-bold text-[var(--text-primary)] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{escCopy.recheckCta}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="escalate-screen-heading"
      className="w-full flex flex-col gap-4"
    >
      {/* Hero Acuity Banner + Primary 108 Action */}
      <div className="rounded-[22px] border border-[var(--accent-crimson)]/45 bg-[var(--tint-crimson-bg)] shadow-[var(--shadow-card)] p-4 flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="h-7 w-7 text-[var(--accent-crimson)] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1 flex-1">
            <span className="self-start rounded-full bg-[var(--accent-crimson)] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
              {escCopy.tiers[vector.acuityTier]}
            </span>
            <h1
              id="escalate-screen-heading"
              ref={headingRef}
              tabIndex={-1}
              className="m-0 text-[22px] font-extrabold tracking-tight leading-tight text-[var(--color-emergency-text)] focus:outline-none"
            >
              {ui.categoryHeaders[vector.category].title}
            </h1>
          </div>
        </div>

        <a
          href={AMBULANCE_TEL_URI}
          className="w-full min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent-crimson)] px-5 py-3 text-[20px] font-extrabold text-white no-underline shadow-[var(--shadow-card)]"
        >
          <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{escCopy.call108Now}</span>
        </a>

        {vector.coachMode !== 'none' && (
          <button
            type="button"
            onClick={() =>
              onLaunchCoach(vector.coachMode as Exclude<CoachMode, 'none'>)
            }
            className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--text-primary)] px-4 py-3 text-[17px] font-bold text-[var(--bg-surface)] cursor-pointer"
          >
            <Activity className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{escCopy.launchCoachCta}</span>
          </button>
        )}

        {/* Required Capabilities Pills */}
        <div className="flex flex-wrap gap-2">
          {vector.requiredCapabilities.map((cap) => (
            <span
              key={cap}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[13px] font-bold text-[var(--text-primary)]"
            >
              {escCopy.capabilities[cap]}
            </span>
          ))}
        </div>
      </div>

      {/* 3-Minute Deterioration Loop Banner -> Direct 110 BPM CPR Bypass */}
      <div
        role="region"
        aria-label={escCopy.deteriorationTitle}
        className={`clinical-card p-3.5 flex flex-col gap-2.5 ${
          threeMinutePromptDue
            ? 'border-[var(--accent-crimson)] bg-[var(--tint-crimson-bg)]'
            : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[14px] font-extrabold text-[var(--text-primary)]">
            <Clock
              className="h-4 w-4 text-[var(--accent-crimson)]"
              aria-hidden="true"
            />
            <span>{escCopy.deteriorationTitle}</span>
          </span>
          <span className="font-mono-telemetry text-[13px] font-bold text-[var(--text-secondary)]">
            {escCopy.deteriorationTimerLabel}:{' '}
            {formatElapsedMmSs(crisisSeconds)}
          </span>
        </div>

        <p className="m-0 text-[15px] font-semibold text-[var(--text-primary)]">
          {escCopy.deteriorationPrompt}
        </p>

        <button
          type="button"
          onClick={() =>
            onLaunchCoach(
              ageGroup === 'infant_under_1' ? 'cpr_infant' : 'cpr_adult',
            )
          }
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--accent-crimson)]/40 bg-[var(--tint-crimson-bg)] px-4 py-2 text-[15px] font-bold text-[var(--color-emergency-text)] cursor-pointer"
        >
          <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{escCopy.deteriorationCta}</span>
        </button>
      </div>

      {/* SBAR Clinical Briefing + STOP Warnings */}
      <div className="clinical-card p-4 flex flex-col gap-3">
        <p className="m-0 flex items-center gap-2 text-[14px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{escCopy.sbarLabel}</span>
        </p>
        <p className="m-0 font-mono-telemetry text-[13px] leading-relaxed text-[var(--text-primary)] break-words">
          {vector.erBriefingSummary}
        </p>

        {vector.stopWarnings.length > 0 && (
          <div className="rounded-2xl border border-[var(--accent-crimson)]/35 bg-[var(--tint-crimson-bg)] p-3 flex flex-col gap-1.5">
            <span className="text-[13px] font-extrabold uppercase tracking-wider text-[var(--color-emergency-text)]">
              {ui.wizardNav.stopDoNotHeading}
            </span>
            <ul className="m-0 pl-5 flex flex-col gap-1 text-[14px] font-semibold text-[var(--text-primary)]">
              {vector.stopWarnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* 108 Dispatcher Script Card (+ 112 / 1033) & 1-Tap Family Beacon */}
      <div className="clinical-card p-4 flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-[18px] font-extrabold text-[var(--text-primary)]">
            {m4Esc.dispatcherCardTitle}
          </h2>
          <p className="m-0 text-[13px] text-[var(--text-secondary)]">
            {m4Esc.dispatcherCardSub}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-1.5 font-mono-telemetry text-[13px] text-[var(--text-primary)]">
          <p className="m-0 font-bold text-[var(--accent-crimson)]">
            {m4Esc.scriptLinePrefix}:{' '}
            {ui.categoryHeaders[vector.category].title} (
            {escCopy.tiers[vector.acuityTier]})
          </p>
          <p className="m-0">
            {m4Esc.scriptTimeLabel}:{' '}
            {vector.lkwElapsedMin !== null
              ? `${vector.lkwElapsedMin} min`
              : 'Unknown'}
          </p>
          <p className="m-0">
            {m4Esc.scriptTargetLabel}:{' '}
            {topHospital?.name ?? 'Nearest Capable Emergency ER'}
          </p>
          {vector.clinicalFlags.length > 0 && (
            <p className="m-0 break-words">
              {m4Esc.scriptFlagsLabel}: {vector.clinicalFlags.join(', ')}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={INDIA_HELPLINES.erss112}
            className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[15px] font-bold text-[var(--text-primary)] no-underline"
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{m4Esc.call112Label}</span>
          </a>
          <a
            href={INDIA_HELPLINES.highway1033}
            className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[15px] font-bold text-[var(--text-primary)] no-underline"
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{m4Esc.call1033Label}</span>
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              const script = `${m4Esc.scriptLinePrefix}: ${ui.categoryHeaders[vector.category].title} | ${vector.erBriefingSummary} | ${m4Esc.scriptTargetLabel}: ${topHospital?.name ?? 'Nearest 108 ER'}`;
              void copyTextToClipboard(script).then((ok) => {
                if (ok) {
                  setScriptCopied(true);
                  onAnnounce(m4Esc.copiedScriptFeedback);
                }
              });
            }}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[15px] font-bold text-[var(--text-primary)] cursor-pointer"
          >
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {scriptCopied ? m4Esc.copiedScriptFeedback : m4Esc.copyScriptCta}
            </span>
          </button>

          <a
            href={buildSafeWhatsAppUrl(
              `PRANA 108 ALERT: ${ui.categoryHeaders[vector.category].title}. ${vector.erBriefingSummary}. Heading to: ${topHospital?.name ?? 'Nearest 108 ER'}${topHospital?.mapsDirectionsUrl ? ` (${topHospital.mapsDirectionsUrl})` : ''}`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--tint-teal-bg)] border border-[var(--accent-emerald)]/40 px-3 py-2 text-[15px] font-bold text-[var(--tint-teal-fg)] no-underline"
          >
            <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{m4Esc.familyBeaconCta}</span>
          </a>
        </div>
      </div>

      {/* Jump Anchors */}
      <div className="grid grid-cols-2 gap-3">
        <a
          href="#hospital-finder-heading"
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[15px] font-bold text-[var(--text-primary)] no-underline shadow-[var(--shadow-card)]"
        >
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{commonCopy.escalation.jumpHospitals}</span>
        </a>
        <a
          href="#stroke-passport-heading"
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--tint-teal-bg)] px-3 py-2 text-[15px] font-bold text-[var(--tint-teal-fg)] no-underline shadow-[var(--shadow-card)]"
        >
          <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{commonCopy.escalation.jumpPassport}</span>
        </a>
      </div>

      {/* Capability-Weighted Hospital Finder (GH-CWR when triageVector active) */}
      <HospitalFinder
        language={language}
        triageVector={vector}
        hospitalsData={hospitalsData}
        isOtpVerified={isOtpVerified}
        onOpenOtp={onOpenOtp}
        onHospitalAdded={onHospitalAdded}
        onCityDistrictActive={onCityDistrictActive}
        onTopHospitalChange={onTopHospitalChange}
      />

      {/* Emergency QR Passport */}
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="min-h-[320px] w-full rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 animate-pulse motion-reduce:animate-none"
          />
        }
      >
        <LazyStrokePassportCard
          key={triageEpisodeId}
          language={language}
          outcome={legacyOutcome}
          nearestHospital={topHospital}
          medicalProfile={medicalProfile}
          onAnnounce={onAnnounce}
        />
      </Suspense>

      <button
        type="button"
        onClick={onStartOver}
        className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 text-[17px] font-bold text-[var(--text-primary)] shadow-[var(--shadow-card)] cursor-pointer"
      >
        <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{commonCopy.handoff.startOverCta}</span>
      </button>
    </section>
  );
}
