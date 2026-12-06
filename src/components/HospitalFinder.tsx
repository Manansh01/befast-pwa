import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import { TIMINGS_MS, TOP_HOSPITALS_COUNT } from '../constants/app';
import { getLocalizedAreaOptions, PUNE_HOSPITALS } from '../data/hospitals';
import { I18N } from '../data/i18n';
import { rankHospitals, type RankedHospital } from '../engine/hospitalRanker';
import { useStrokeLocation } from '../hooks/useStrokeLocation';
import type { Language } from '../types/stroke';
import { HospitalCard } from './hospital/HospitalCard';

interface HospitalFinderProps {
  language: Language;
  onTopHospitalChange?:
    ((hospital: RankedHospital | undefined) => void) | undefined;
}

/**
 * Displays Pune stroke hospitals sorted by 4-second GPS distance or manual
 * Pune area selection without blocking modals.
 */
export function HospitalFinder({
  language,
  onTopHospitalChange,
}: HospitalFinderProps) {
  const copy = I18N[language];
  const {
    locationInput,
    status,
    errorReason,
    selectedArea,
    selectManualArea,
    retryGps,
  } = useStrokeLocation();
  const [showAll, setShowAll] = useState(false);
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

  const rankedHospitals = useMemo(
    () => rankHospitals(PUNE_HOSPITALS, locationInput),
    [locationInput],
  );

  const topHospital = rankedHospitals[0];

  useEffect(() => {
    onTopHospitalChange?.(topHospital);
  }, [topHospital, onTopHospitalChange]);

  const areaOptions = useMemo(
    () => getLocalizedAreaOptions(language),
    [language],
  );

  const visibleHospitals = showAll
    ? rankedHospitals
    : rankedHospitals.slice(0, TOP_HOSPITALS_COUNT);

  return (
    <section
      aria-labelledby="hospital-finder-heading"
      className="w-full flex flex-col gap-4"
    >
      <div className="rounded-[20px] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-card)] p-4 flex flex-col gap-3">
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
          {status === 'gps_ready' && copy.escalation.gpsActiveNotice}
          {status === 'fallback_area' &&
            (errorReason === 'denied'
              ? copy.escalation.gpsDeniedNotice
              : copy.escalation.fallbackNotice)}
        </p>

        <div className="flex flex-col gap-3">
          <label
            htmlFor="pune-area-select"
            className="text-[20px] font-semibold text-[var(--color-text)]"
          >
            {copy.escalation.selectAreaPune}
          </label>
          <select
            id="pune-area-select"
            value={selectedArea}
            onChange={(event) => selectManualArea(event.target.value)}
            className="w-full min-w-0 min-h-[48px] truncate text-ellipsis overflow-hidden rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-medium text-[var(--color-text)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
          >
            <option value="">{copy.escalation.allAreasOption}</option>
            {areaOptions.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          {status === 'fallback_area' && (
            <button
              type="button"
              onClick={retryGps}
              className="w-full min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-[20px] font-bold text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
            >
              <LocateFixed className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{copy.escalation.retryGpsCta}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {visibleHospitals.map((hospital) => (
          <HospitalCard
            key={hospital.id}
            hospital={hospital}
            language={language}
            isLocating={status === 'locating'}
            isCallPressed={pressedHospitalId === hospital.id}
            onCallPress={handleCallPress}
          />
        ))}
      </div>

      {rankedHospitals.length > TOP_HOSPITALS_COUNT && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="w-full min-h-[56px] min-w-[48px] rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-[22px] font-bold leading-tight text-[var(--color-text)] shadow-[var(--shadow-card)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          {showAll
            ? copy.escalation.showTopFive
            : copy.escalation.showAllHospitals}
        </button>
      )}
    </section>
  );
}
