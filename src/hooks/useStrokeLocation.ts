import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LocationInput } from '../engine/hospitalRanker';

export type StrokeLocationStatus = 'locating' | 'gps_ready' | 'fallback_area';
export type GeolocationErrorReason = 'denied' | 'unavailable' | null;

export interface UseStrokeLocationResult {
  locationInput: LocationInput;
  status: StrokeLocationStatus;
  errorReason: GeolocationErrorReason;
  selectedArea: string;
  selectManualArea: (area: string) => void;
  retryGps: () => void;
}

const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 4000,
  maximumAge: 60000,
};

const HARD_TIMEOUT_MS = 4000;

export function useStrokeLocation(): UseStrokeLocationResult {
  const [status, setStatus] = useState<StrokeLocationStatus>('locating');
  const [errorReason, setErrorReason] = useState<GeolocationErrorReason>(null);
  const [selectedArea, setSelectedArea] = useState<string>('');
  const [gpsCoords, setGpsCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const requestIdRef = useRef(0);
  const timeoutTimerRef = useRef<number | null>(null);

  const clearHardTimeout = useCallback(() => {
    if (timeoutTimerRef.current !== null) {
      window.clearTimeout(timeoutTimerRef.current);
      timeoutTimerRef.current = null;
    }
  }, []);

  const requestGps = useCallback(() => {
    clearHardTimeout();
    requestIdRef.current += 1;
    const activeRequestId = requestIdRef.current;

    if (
      typeof navigator === 'undefined' ||
      !('geolocation' in navigator) ||
      typeof navigator.geolocation?.getCurrentPosition !== 'function'
    ) {
      setGpsCoords(null);
      setErrorReason('unavailable');
      setStatus('fallback_area');
      return;
    }

    setErrorReason(null);
    setStatus('locating');

    timeoutTimerRef.current = window.setTimeout(() => {
      if (requestIdRef.current !== activeRequestId) {
        return;
      }
      requestIdRef.current += 1;
      setGpsCoords(null);
      setErrorReason('unavailable');
      setStatus('fallback_area');
    }, HARD_TIMEOUT_MS);

    try {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (requestIdRef.current !== activeRequestId) {
            return;
          }
          clearHardTimeout();
          setGpsCoords({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
          setErrorReason(null);
          setStatus('gps_ready');
        },
        (err) => {
          if (requestIdRef.current !== activeRequestId) {
            return;
          }
          clearHardTimeout();
          setGpsCoords(null);
          setErrorReason(err && err.code === 1 ? 'denied' : 'unavailable');
          setStatus('fallback_area');
        },
        GEOLOCATION_OPTIONS,
      );
    } catch {
      if (requestIdRef.current !== activeRequestId) {
        return;
      }
      clearHardTimeout();
      setGpsCoords(null);
      setErrorReason('unavailable');
      setStatus('fallback_area');
    }
  }, [clearHardTimeout]);

  useEffect(() => {
    requestGps();
    return () => {
      requestIdRef.current += 1;
      clearHardTimeout();
    };
  }, [requestGps, clearHardTimeout]);

  const selectManualArea = useCallback(
    (area: string) => {
      requestIdRef.current += 1;
      clearHardTimeout();
      setSelectedArea(area);
      setGpsCoords(null);
      setErrorReason(null);
      setStatus('fallback_area');
    },
    [clearHardTimeout],
  );

  const retryGps = useCallback(() => {
    requestGps();
  }, [requestGps]);

  const locationInput = useMemo<LocationInput>(() => {
    if (status === 'gps_ready' && gpsCoords !== null) {
      return {
        mode: 'gps',
        lat: gpsCoords.lat,
        lng: gpsCoords.lng,
      };
    }
    if (selectedArea.trim().length > 0) {
      return {
        mode: 'area',
        area: selectedArea,
      };
    }
    return { mode: 'none' };
  }, [status, gpsCoords, selectedArea]);

  return {
    locationInput,
    status,
    errorReason,
    selectedArea,
    selectManualArea,
    retryGps,
  };
}
