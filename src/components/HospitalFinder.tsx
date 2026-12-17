import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Building2, LocateFixed, MapPin, ShieldAlert } from 'lucide-react';
import {
  AMBULANCE_TEL_URI,
  TIMINGS_MS,
  TOP_HOSPITALS_COUNT,
} from '../constants/app';
import { PUNE_HOSPITALS } from '../data/hospitals';
import { I18N } from '../data/i18n';
import {
  getCityById,
  getCitySearchLabel,
  getLastCityId,
} from '../data/locations';
import { M4_COPY } from '../data/m4Copy';
import { TRIAGE_UI_COPY } from '../data/triageContent';
import { evaluateGHCWR } from '../engine/gh-cwr';
import {
  rankHospitals,
  type LocationInput,
  type RankedHospital,
} from '../engine/hospitalRanker';
import { useGeolocation } from '../hooks/useGeolocation';
import type { ClinicalTriageVector } from '../types/emergency';
import type {
  CapableHospitalResult,
  EmergencyHospital,
  GhcwrLocationInput,
} from '../types/hospital';
import type { Language } from '../types/stroke';
import { HospitalCard } from './hospital/HospitalCard';
import {
  AddHospitalModal,
  VerifyHospitalModal,
} from './hospital/HospitalHubModals';
import { CitySearch } from './location/CitySearch';

interface HospitalFinderProps {
  language: Language;
  triageVector?: ClinicalTriageVector | undefined;
  hospitalsData?: readonly EmergencyHospital[] | undefined;
  isOtpVerified?: boolean | undefined;
  onOpenOtp?: (() => void) | undefined;
  onHospitalAdded?: ((hospital: EmergencyHospital) => void) | undefined;
  onCityDistrictActive?: ((districtCode: string) => void) | undefined;
  onTopHospitalChange?:
    | ((hospital: RankedHospital | CapableHospitalResult | undefined) => void)
    | undefined;
}

/**
 * Progressive hospital finder: uses GH-CWR capability-window routing when an active
 * PCDM triage vector is present, and preserves legacy stroke distance ranking otherwise.
 */
export function HospitalFinder({
  language,
  triageVector,
  hospitalsData,
  isOtpVerified = false,
  onOpenOtp,
  onHospitalAdded,
  onCityDistrictActive,
  onTopHospitalChange,
}: HospitalFinderProps) {
  const copy = I18N[language];
  const escCopy = TRIAGE_UI_COPY[language].escalation;
  const hubCopy = M4_COPY[language].hospitalHub;
  const { status, coords, selectedCity, selectCity, retry, useMyLocation } =
    useGeolocation();
  const [showAll, setShowAll] = useState(false);
  const [preferPublicOrPmjay, setPreferPublicOrPmjay] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [pressedHospitalId, setPressedHospitalId] = useState<string | null>(
    null,
  );
  const pressedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pressedTimerRef.current !== null) {
        window.clearTimeout(pressedTimerRef.current);
      }
    };
  }, []);

  const handleCallPress = useCallback((hospitalId: string) => {
    setPressedHospitalId(hospitalId);
    if (pressedTimerRef.current !== null) {
      window.clearTimeout(pressedTimerRef.current);
    }
    pressedTimerRef.current = window.setTimeout(() => {
      setPressedHospitalId(null);
      pressedTimerRef.current = null;
    }, TIMINGS_MS.callPressedFeedback);
  }, []);

  const isPanIndiaMode = Boolean(hospitalsData && hospitalsData.length > 0);
  const sourceHospitals: readonly EmergencyHospital[] = isPanIndiaMode
    ? (hospitalsData as readonly EmergencyHospital[])
    : PUNE_HOSPITALS;

  useEffect(() => {
    if (selectedCity?.districtCode) {
      onCityDistrictActive?.(selectedCity.districtCode);
    }
  }, [onCityDistrictActive, selectedCity?.districtCode]);

  const hasGpsFix =
    (status === 'coarse' || status === 'refined') && coords !== null;
  const hasCoveredCity =
    status === 'manual' &&
    selectedCity !== null &&
    (isPanIndiaMode || selectedCity.hasHospitalData === true);

  const locationInput = useMemo<LocationInput>(() => {
    if (hasGpsFix && coords) {
      return { mode: 'gps', lat: coords.lat, lng: coords.lng };
    }
    if (hasCoveredCity && selectedCity) {
      return {
        mode: 'city',
        cityId: selectedCity.id,
        lat: selectedCity.lat,
        lng: selectedCity.lng,
        label: getCitySearchLabel(selectedCity, language),
      };
    }
    return { mode: 'none' };
  }, [coords, hasCoveredCity, hasGpsFix, language, selectedCity]);

  const ghcwrLocation = useMemo<GhcwrLocationInput>(() => {
    if (hasGpsFix && coords) {
      return { mode: 'gps', lat: coords.lat, lng: coords.lng };
    }
    if (hasCoveredCity && selectedCity) {
      return {
        mode: 'city',
        cityId: selectedCity.id,
        lat: selectedCity.lat,
        lng: selectedCity.lng,
      };
    }
    return { mode: 'none' };
  }, [coords, hasCoveredCity, hasGpsFix, selectedCity]);

  // One order key per location intent. Coarse and refined GPS share a key so a
  // background accuracy update can never reorder cards under the user's thumb.
  const orderKey = hasGpsFix
    ? `gps:${sourceHospitals.length}:${triageVector?.acuityTier ?? 'legacy'}:${preferPublicOrPmjay ? 'pmjay' : 'std'}`
    : hasCoveredCity && selectedCity
      ? `city:${selectedCity.id}:${sourceHospitals.length}:${triageVector?.acuityTier ?? 'legacy'}:${preferPublicOrPmjay ? 'pmjay' : 'std'}`
      : `none:${sourceHospitals.length}:${triageVector?.acuityTier ?? 'legacy'}:${preferPublicOrPmjay ? 'pmjay' : 'std'}`;

  const frozenOrder = useMemo(() => {
    if (triageVector) {
      return evaluateGHCWR(sourceHospitals, ghcwrLocation, triageVector, {
        preferPublicOrPmjay,
      }).map((hospital) => hospital.id);
    }
    return rankHospitals(sourceHospitals, locationInput).map(
      (hospital) => hospital.id,
    );
    // Intentionally keyed by location intent, not by every coordinate update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey]);

  const rankedHospitals = useMemo<
    Array<RankedHospital | CapableHospitalResult>
  >(() => {
    if (triageVector) {
      return evaluateGHCWR(sourceHospitals, ghcwrLocation, triageVector, {
        preferPublicOrPmjay,
        stableOrder: frozenOrder,
      });
    }
    return rankHospitals(sourceHospitals, locationInput, {
      stableOrder: frozenOrder,
    });
  }, [
    frozenOrder,
    ghcwrLocation,
    locationInput,
    preferPublicOrPmjay,
    sourceHospitals,
    triageVector,
  ]);

  const selectedCityWithoutData =
    !isPanIndiaMode &&
    status === 'manual' &&
    selectedCity !== null &&
    !selectedCity.hasHospitalData;
  const gpsOutsideCoverage = hasGpsFix && rankedHospitals.length === 0;
  const noCoverage = selectedCityWithoutData || gpsOutsideCoverage;
  const coverageLabel = selectedCity
    ? getCitySearchLabel(selectedCity, language)
    : copy.escalation.yourLocationLabel;

  const topHospital = noCoverage ? undefined : rankedHospitals[0];

  useEffect(() => {
    onTopHospitalChange?.(topHospital);
  }, [topHospital, onTopHospitalChange]);

  const recentCityId = getLastCityId();

  const visibleHospitals = showAll
    ? rankedHospitals
    : rankedHospitals.slice(0, TOP_HOSPITALS_COUNT);

  const showRetry =
    status === 'denied' || status === 'unavailable' || status === 'timeout';

  return (
    <section
      aria-labelledby="hospital-finder-heading"
      className="w-full flex flex-col gap-4"
    >
      <div className="clinical-card p-4 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <MapPin
            className="h-6 w-6 text-[var(--color-emergency)] shrink-0"
            aria-hidden="true"
          />
          <h2
            id="hospital-finder-heading"
            className="text-[22px] font-bold leading-snug text-[var(--color-text)] m-0"
          >
            {copy.escalation.sectionTitle}
          </h2>
        </div>

        <p
          role="status"
          aria-live="polite"
          className="text-[20px] font-medium text-[var(--color-text-muted)] m-0 flex items-center gap-2"
        >
          {status === 'locating' && (
            <>
              <span
                aria-hidden="true"
                className="inline-block h-3 w-3 rounded-full bg-[var(--color-emergency)] animate-pulse motion-reduce:animate-none shrink-0"
              />
              <span>{copy.escalation.locatingStatus}</span>
            </>
          )}
          {status === 'coarse' && copy.escalation.gpsCoarseNotice}
          {status === 'refined' && copy.escalation.gpsRefinedNotice}
          {status === 'manual' && selectedCityWithoutData && (
            <span>{copy.escalation.noCoverageTitle}</span>
          )}
          {status === 'manual' &&
            !selectedCityWithoutData &&
            copy.escalation.cityResultsPrefix}
          {status === 'denied' && copy.escalation.gpsDeniedNotice}
          {status === 'unavailable' && copy.escalation.gpsUnavailableNotice}
          {status === 'timeout' && copy.escalation.gpsTimeoutNotice}
          {status === 'insecure' && copy.escalation.insecureNotice}
          {status === 'unsupported' && copy.escalation.unsupportedNotice}
        </p>

        <CitySearch
          language={language}
          selectedCity={selectedCity}
          recentCityId={recentCityId}
          onSelectCity={selectCity}
          onUseMyLocation={useMyLocation}
        />

        {(triageVector || isPanIndiaMode) && (
          <div className="flex flex-wrap items-center gap-2">
            {triageVector && (
              <button
                type="button"
                aria-pressed={preferPublicOrPmjay}
                onClick={() => setPreferPublicOrPmjay((prev) => !prev)}
                className={`min-h-[48px] inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-[14px] font-bold cursor-pointer ${
                  preferPublicOrPmjay
                    ? 'border-[var(--accent-emerald)] bg-[var(--tint-teal-bg)] text-[var(--tint-teal-fg)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                }`}
              >
                <span>{escCopy.preferPmjayToggle}</span>
              </button>
            )}
            {isPanIndiaMode && (
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[14px] font-bold text-[var(--text-primary)] cursor-pointer"
              >
                <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{hubCopy.addHospitalCta}</span>
              </button>
            )}
          </div>
        )}

        {showRetry && (
          <button
            type="button"
            onClick={retry}
            className="w-full min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] px-4 py-3 text-[20px] font-bold text-[var(--color-text)] cursor-pointer transition-colors hover:border-[var(--color-border)] active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
          >
            <LocateFixed className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{copy.escalation.retryGpsCta}</span>
          </button>
        )}
      </div>

      {noCoverage ? (
        <div
          role="alert"
          className="rounded-[22px] border border-[var(--color-emergency)]/45 bg-[var(--color-emergency-soft)] shadow-[var(--shadow-card)] p-4 flex flex-col gap-3"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert
              className="h-6 w-6 shrink-0 mt-0.5 text-[var(--color-emergency-text)]"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <h3 className="text-[22px] font-bold leading-snug text-[var(--color-emergency-text)] m-0">
                {copy.escalation.noCoverageTitle} {coverageLabel}
              </h3>
              <p className="text-[20px] font-medium leading-snug text-[var(--color-emergency-text)] m-0">
                {copy.escalation.noCoverageBody}
              </p>
            </div>
          </div>

          <a
            href={AMBULANCE_TEL_URI}
            className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-emergency)] px-4 py-3 text-[22px] font-bold leading-tight text-[var(--color-on-solid)] no-underline active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
          >
            {copy.call108Cta}
          </a>
        </div>
      ) : (
        <>
          {status === 'manual' && hasCoveredCity && selectedCity && (
            <p className="text-[20px] font-medium text-[var(--color-text-muted)] m-0">
              {copy.escalation.cityResultsPrefix}{' '}
              <strong className="text-[var(--color-text)]">
                {getCitySearchLabel(selectedCity, language)}
              </strong>
            </p>
          )}

          {!hasGpsFix && status !== 'manual' && (
            <p className="text-[20px] font-medium text-[var(--color-text-muted)] m-0">
              {copy.escalation.bundledPuneNotice}
            </p>
          )}

          <div className="flex flex-col gap-3">
            {visibleHospitals.map((hospital) => (
              <HospitalCard
                key={hospital.id}
                hospital={hospital}
                language={language}
                isLocating={status === 'locating'}
                isApproximate={status === 'coarse'}
                isCallPressed={pressedHospitalId === hospital.id}
                onCallPress={handleCallPress}
                onVerifyClick={
                  isPanIndiaMode
                    ? (id, hospName) => setVerifyTarget({ id, name: hospName })
                    : undefined
                }
              />
            ))}
          </div>

          {rankedHospitals.length > TOP_HOSPITALS_COUNT && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="w-full min-h-[56px] min-w-[48px] rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-3 text-[22px] font-bold leading-tight text-[var(--color-text)] shadow-[var(--shadow-card)] cursor-pointer transition-colors hover:border-[var(--color-border)] active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
            >
              {showAll
                ? copy.escalation.showTopFive
                : copy.escalation.showAllHospitals}
            </button>
          )}
        </>
      )}

      {showAddModal && (
        <AddHospitalModal
          language={language}
          cityId={selectedCity?.id ?? recentCityId ?? 'pune'}
          districtCode={
            selectedCity?.districtCode ??
            getCityById(recentCityId ?? 'pune')?.districtCode ??
            'MH-PUN'
          }
          stateCode={
            selectedCity?.stateCode ??
            getCityById(recentCityId ?? 'pune')?.stateCode ??
            'MH'
          }
          defaultLat={coords?.lat ?? selectedCity?.lat ?? 18.5204}
          defaultLng={coords?.lng ?? selectedCity?.lng ?? 73.8567}
          isOtpVerified={isOtpVerified}
          onOpenOtp={() => {
            setShowAddModal(false);
            onOpenOtp?.();
          }}
          onHospitalAdded={(hosp) => onHospitalAdded?.(hosp)}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {verifyTarget && (
        <VerifyHospitalModal
          language={language}
          hospitalId={verifyTarget.id}
          hospitalName={verifyTarget.name}
          isOtpVerified={isOtpVerified}
          onOpenOtp={() => {
            setVerifyTarget(null);
            onOpenOtp?.();
          }}
          onClose={() => setVerifyTarget(null)}
        />
      )}
    </section>
  );
}
