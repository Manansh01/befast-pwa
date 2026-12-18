import { memo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Navigation,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import {
  getLocalizedAreaName,
  getLocalizedHospitalName,
} from '../../data/hospitals';
import { I18N } from '../../data/i18n';
import { M4_COPY } from '../../data/m4Copy';
import { TRIAGE_UI_COPY } from '../../data/triageContent';
import type { RankedHospital } from '../../engine/hospitalRanker';
import type { EmergencyCategory } from '../../types/emergency';
import type { CapableHospitalResult } from '../../types/hospital';
import type { Language } from '../../types/stroke';
import { buildSafeMapsUrl, buildSafeTelUri } from '../../utils/passport';

interface HospitalCardProps {
  hospital: RankedHospital | CapableHospitalResult;
  language: Language;
  isLocating: boolean;
  isApproximate?: boolean;
  isCallPressed: boolean;
  onCallPress: (hospitalId: string) => void;
  onVerifyClick?:
    ((hospitalId: string, hospitalName: string) => void) | undefined;
  emergencyCategory?: EmergencyCategory | undefined;
}

function resolveTierBadge(
  hospital: RankedHospital | CapableHospitalResult,
  ghResult: CapableHospitalResult | null,
  language: Language,
  emergencyCategory?: EmergencyCategory,
): { label: string; isPriority: boolean } {
  const copy = I18N[language];
  const headers = TRIAGE_UI_COPY[language].categoryHeaders;
  const tags = ghResult?.rationaleTags ?? [];

  if (tags.includes('CATH_LAB_PRIORITY')) {
    return { label: `${headers.cardiac.title} · Cath Lab`, isPriority: true };
  }
  if (tags.includes('RESPIRATORY_ICU_MATCH')) {
    return { label: `${headers.airway.title} · ICU`, isPriority: true };
  }
  if (tags.includes('TRAUMA_LEVEL_1_MATCH')) {
    return { label: `${headers.trauma.title} · Level-1`, isPriority: true };
  }
  if (emergencyCategory && emergencyCategory !== 'neuro') {
    return {
      label: headers[emergencyCategory].title,
      isPriority: ghResult?.capabilityMatch === 'full',
    };
  }
  if (
    tags.includes('NEAREST_STABILIZATION') &&
    !tags.includes('STROKE_CENTER_MATCH') &&
    !tags.includes('THROMBECTOMY_WINDOW_MATCH')
  ) {
    return { label: 'Emergency Stabilization ER', isPriority: false };
  }

  const isComprehensive = hospital.strokeTier === 'comprehensive';
  return {
    label: isComprehensive
      ? copy.escalation.comprehensiveCenter
      : copy.escalation.primaryCenter,
    isPriority: isComprehensive,
  };
}

/**
 * Renders a single emergency hospital card with max 2 primary CTAs (Maps &
 * Emergency Desk tel link) and non-shifting distance badge skeleton while GPS resolves.
 */
export const HospitalCard = memo(function HospitalCard({
  hospital,
  language,
  isLocating,
  isApproximate = false,
  isCallPressed,
  onCallPress,
  onVerifyClick,
  emergencyCategory,
}: HospitalCardProps) {
  const copy = I18N[language];
  const escCopy = TRIAGE_UI_COPY[language].escalation;
  const hubCopy = M4_COPY[language].hospitalHub;
  const ghResult = 'capabilityMatch' in hospital ? hospital : null;
  const tierBadge = resolveTierBadge(
    hospital,
    ghResult,
    language,
    emergencyCategory,
  );
  const hasPmjay = ghResult?.rationaleTags.includes('PMJAY_AVAILABLE') ?? false;
  const hasGovtFree = ghResult?.rationaleTags.includes('GOVT_FREE_ER') ?? false;

  return (
    <article className="clinical-card p-4 flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-[20px] font-bold leading-tight ${
                tierBadge.isPriority
                  ? 'bg-[var(--color-emergency-soft)] border border-[var(--color-emergency)]/40 text-[var(--color-emergency-text)]'
                  : 'bg-[var(--color-surface-muted)] text-[var(--color-text)]'
              }`}
            >
              {tierBadge.label}
            </span>

            {hospital.distanceKm !== null && isApproximate && (
              <span className="inline-flex items-center rounded-full border border-[var(--color-unsure)]/45 bg-[var(--color-unsure-soft)] px-3 py-1 text-[20px] font-semibold leading-tight text-[var(--color-unsure-text)]">
                {copy.escalation.approximateBadge}
              </span>
            )}

            {hospital.distanceKm === null && hospital.isSelectedAreaMatch && (
              <span className="inline-flex items-center rounded-full border border-[var(--color-calm)]/45 bg-[var(--color-calm-soft)] px-3 py-1 text-[20px] font-semibold leading-tight text-[var(--color-calm-text)]">
                {copy.escalation.selectedAreaBadge}
              </span>
            )}
          </div>

          {isLocating && hospital.distanceKm === null && (
            <span
              aria-hidden="true"
              className="inline-block h-8 w-24 rounded-full bg-[var(--color-surface-muted)] border border-[var(--color-border-subtle)] animate-pulse motion-reduce:animate-none"
            />
          )}

          {hospital.distanceKm !== null && (
            <span className="inline-flex items-center rounded-full bg-[var(--color-brand-soft)] px-3 py-1 text-[20px] font-bold leading-tight text-[var(--color-brand-text)]">
              {hospital.distanceKm} {copy.escalation.kmAway}
            </span>
          )}
        </div>

        <h3 className="text-[22px] font-bold leading-snug text-[var(--color-text)] m-0">
          {getLocalizedHospitalName(hospital, language)}
        </h3>

        <p className="text-[20px] font-medium text-[var(--color-text-muted)] m-0">
          {getLocalizedAreaName(hospital.area, language)}
        </p>

        {!hospital.verified && (
          <p className="inline-flex items-start gap-2 rounded-2xl border border-[var(--color-unsure)] bg-[var(--color-unsure-soft)] p-2.5 text-[20px] font-medium leading-snug text-[var(--color-unsure-text)] m-0">
            <AlertCircle className="h-5 w-5 shrink-0 mt-1" aria-hidden="true" />
            <span>{copy.escalation.unverifiedPhoneNote}</span>
          </p>
        )}

        {(hasPmjay || hasGovtFree || ghResult?.isTransferTrapRisk) && (
          <div className="flex flex-wrap items-center gap-2">
            {hasPmjay && (
              <span className="inline-flex items-center rounded-full bg-[var(--tint-teal-bg)] px-2.5 py-0.5 text-[13px] font-bold text-[var(--tint-teal-fg)]">
                {escCopy.pmjayBadge}
              </span>
            )}
            {hasGovtFree && (
              <span className="inline-flex items-center rounded-full bg-[var(--tint-teal-bg)] px-2.5 py-0.5 text-[13px] font-bold text-[var(--tint-teal-fg)]">
                {escCopy.govtFreeBadge}
              </span>
            )}
            {ghResult?.isTransferTrapRisk && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-unsure-soft)] border border-[var(--accent-amber)]/40 px-2.5 py-0.5 text-[13px] font-bold text-[var(--color-unsure-text)]">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{escCopy.transferTrapBadge}</span>
              </span>
            )}
          </div>
        )}

        {ghResult?.routeWarning && (
          <p className="m-0 rounded-xl border border-[var(--accent-amber)]/40 bg-[var(--color-unsure-soft)] px-3 py-2 text-[14px] font-semibold text-[var(--color-unsure-text)]">
            {ghResult.routeWarning}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <a
          href={
            hospital.mapsDirectionsUrl ||
            buildSafeMapsUrl(hospital.lat, hospital.lng)
          }
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-text)] px-4 py-3 text-[22px] font-bold leading-tight text-[var(--color-surface)] no-underline shadow-sm active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
        >
          <Navigation className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span className="text-center">
            {copy.escalation.openMapsDirections}
          </span>
        </a>

        <a
          href={hospital.telUri || buildSafeTelUri(hospital.emergencyPhone)}
          onClick={() => onCallPress(hospital.id)}
          className={`w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-[22px] font-bold leading-tight no-underline transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)] ${
            isCallPressed
              ? 'border-[var(--color-emergency)] bg-[var(--color-emergency-soft)] text-[var(--color-emergency-text)]'
              : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] text-[var(--color-text)] hover:border-[var(--color-border)] active:opacity-90'
          }`}
        >
          <PhoneCall className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>
            {isCallPressed
              ? copy.escalation.callingLabel
              : copy.escalation.callEmergencyDesk}
          </span>
        </a>

        {onVerifyClick && (
          <button
            type="button"
            onClick={() =>
              onVerifyClick(
                hospital.id,
                getLocalizedHospitalName(hospital, language),
              )
            }
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-[15px] font-bold text-[var(--text-secondary)] cursor-pointer hover:text-[var(--text-primary)]"
          >
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{hubCopy.verifyButtonLabel}</span>
          </button>
        )}
      </div>
    </article>
  );
});
