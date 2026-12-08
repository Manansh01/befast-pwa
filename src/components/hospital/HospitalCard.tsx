import { memo } from 'react';
import { AlertCircle, Navigation, PhoneCall } from 'lucide-react';
import {
  getLocalizedAreaName,
  getLocalizedHospitalName,
} from '../../data/hospitals';
import { I18N } from '../../data/i18n';
import type { RankedHospital } from '../../engine/hospitalRanker';
import type { Language } from '../../types/stroke';
import { buildSafeMapsUrl, buildSafeTelUri } from '../../utils/passport';

interface HospitalCardProps {
  hospital: RankedHospital;
  language: Language;
  isLocating: boolean;
  isApproximate?: boolean;
  isCallPressed: boolean;
  onCallPress: (hospitalId: string) => void;
}

/**
 * Renders a single Pune stroke center card with max 2 primary CTAs (Maps &
 * Emergency Desk tel link) and non-shifting distance badge skeleton while GPS resolves.
 */
export const HospitalCard = memo(function HospitalCard({
  hospital,
  language,
  isLocating,
  isApproximate = false,
  isCallPressed,
  onCallPress,
}: HospitalCardProps) {
  const copy = I18N[language];
  const isComprehensive = hospital.strokeTier === 'comprehensive';

  return (
    <article className="rounded-[20px] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-card)] p-4 flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-xl px-2.5 py-1 text-[20px] font-bold leading-tight ${
              isComprehensive
                ? 'bg-[var(--color-emergency)] text-[var(--color-on-solid)]'
                : 'bg-[var(--color-text)] text-[var(--color-surface)]'
            }`}
          >
            {isComprehensive
              ? copy.escalation.comprehensiveCenter
              : copy.escalation.primaryCenter}
          </span>

          {isLocating && hospital.distanceKm === null && (
            <span
              aria-hidden="true"
              className="inline-block h-8 w-24 rounded-xl bg-[var(--color-surface-muted)] border border-[var(--color-border-subtle)] animate-pulse motion-reduce:animate-none"
            />
          )}

          {hospital.distanceKm !== null && (
            <span className="inline-flex items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 py-1 text-[20px] font-bold leading-tight text-[var(--color-text)]">
              {hospital.distanceKm} {copy.escalation.kmAway}
            </span>
          )}

          {hospital.distanceKm !== null && isApproximate && (
            <span className="inline-flex items-center rounded-xl border border-[var(--color-unsure)] bg-[var(--color-unsure-soft)] px-2.5 py-1 text-[20px] font-bold leading-tight text-[var(--color-unsure-text)]">
              {copy.escalation.approximateBadge}
            </span>
          )}

          {hospital.distanceKm === null && hospital.isSelectedAreaMatch && (
            <span className="inline-flex items-center rounded-xl border border-[var(--color-calm)] bg-[var(--color-calm-soft)] px-2.5 py-1 text-[20px] font-bold leading-tight text-[var(--color-calm-text)]">
              {copy.escalation.selectedAreaBadge}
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
      </div>

      <div className="flex flex-col gap-3">
        <a
          href={buildSafeMapsUrl(hospital.lat, hospital.lng)}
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
          href={buildSafeTelUri(hospital.emergencyPhone)}
          onClick={() => onCallPress(hospital.id)}
          className={`w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-[22px] font-bold leading-tight no-underline transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)] ${
            isCallPressed
              ? 'border-[var(--color-emergency)] bg-[var(--color-emergency-soft)] text-[var(--color-emergency-text)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] active:bg-[var(--color-surface-muted)]'
          }`}
        >
          <PhoneCall className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span className="text-center">
            {isCallPressed
              ? copy.escalation.callingLabel
              : copy.escalation.callEmergencyDesk}
          </span>
        </a>
      </div>
    </article>
  );
});
