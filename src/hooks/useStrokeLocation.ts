import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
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

interface GeolocationHandlers {
  onSuccess: (coords: { lat: number; lng: number }) => void;
  onFallback: (reason: 'denied' | 'unavailable') => void;
}

function startGeolocationProbe(
  requestIdRef: MutableRefObject<number>,
  timeoutTimerRef: MutableRefObject<number | null>,
  clearHardTimeout: () => void,
  handlers: GeolocationHandlers,
): void {
  clearHardTimeout();
  requestIdRef.current += 1;
  const activeRequestId = requestIdRef.current;

  if (
    typeof navigator === 'undefined' ||
    !('geolocation' in navigator) ||
    typeof navigator.geolocation?.getCurrentPosition !== 'function'
  ) {
    // Defer fallback transition so mount effects never set state synchronously.
    timeoutTimerRef.current = window.setTimeout(() => {
      if (requestIdRef.current === activeRequestId) {
        handlers.onFallback('unavailable');
      }
    }, 0);
    return;
  }

  timeoutTimerRef.current = window.setTimeout(() => {
    if (requestIdRef.current !== activeRequestId) {
      return;
    }
    requestIdRef.current += 1;
    handlers.onFallback('unavailable');
  }, HARD_TIMEOUT_MS);

  try {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (requestIdRef.current !== activeRequestId) {
          return;
        }
        clearHardTimeout();
        handlers.onSuccess({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      (err) => {
        if (requestIdRef.current !== activeRequestId) {
          return;
        }
        clearHardTimeout();
        handlers.onFallback(err && err.code === 1 ? 'denied' : 'unavailable');
      },
      GEOLOCATION_OPTIONS,
    );
  } catch {
    // Defer fallback transition cleanly if geolocation throws synchronously.
    clearHardTimeout();
    timeoutTimerRef.current = window.setTimeout(() => {
      if (requestIdRef.current === activeRequestId) {
        handlers.onFallback('unavailable');
      }
    }, 0);
  }
}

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

  const handleSuccess = useCallback((coords: { lat: number; lng: number }) => {
    setGpsCoords(coords);
    setErrorReason(null);
    setStatus('gps_ready');
  }, []);

  const handleFallback = useCallback((reason: 'denied' | 'unavailable') => {
    setGpsCoords(null);
    setErrorReason(reason);
    setStatus('fallback_area');
  }, []);

  useEffect(() => {
    startGeolocationProbe(requestIdRef, timeoutTimerRef, clearHardTimeout, {
      onSuccess: handleSuccess,
      onFallback: handleFallback,
    });
    return () => {
      requestIdRef.current += 1;
      clearHardTimeout();
    };
  }, [clearHardTimeout, handleSuccess, handleFallback]);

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
    setErrorReason(null);
    setStatus('locating');
    startGeolocationProbe(requestIdRef, timeoutTimerRef, clearHardTimeout, {
      onSuccess: handleSuccess,
      onFallback: handleFallback,
    });
  }, [clearHardTimeout, handleSuccess, handleFallback]);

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
