import { useCallback, useEffect, useRef, useState } from 'react';
import { TIMINGS_MS } from '../constants/app';
import { getCityById, saveLastCityId } from '../data/locations';
import type { FlatCity } from '../types/location';

/**
 * Progressive geolocation states. `coarse` means a first fix is rendering;
 * `refined` means a higher-accuracy update arrived during the watch window.
 */
export type GeoStatus =
  | 'locating'
  | 'coarse'
  | 'refined'
  | 'manual'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'insecure'
  | 'unsupported';

export type LocationSource = 'gps' | 'manual' | 'none';

export interface GeolocationFix {
  lat: number;
  lng: number;
}

export interface UseGeolocationResult {
  status: GeoStatus;
  source: LocationSource;
  coords: GeolocationFix | null;
  accuracyM: number | null;
  selectedCity: FlatCity | null;
  selectCity: (cityId: string) => void;
  useMyLocation: () => void;
  retry: () => void;
}

interface ActiveRun {
  id: number;
  stopped: boolean;
  watchId: number | null;
  refineEndTimer: number | null;
}

const COARSE_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: TIMINGS_MS.gpsCoarseTimeout,
  maximumAge: TIMINGS_MS.gpsMaxAge,
};

const REFINE_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: TIMINGS_MS.gpsWatchTimeout,
  maximumAge: 0,
};

function initialStatus(): GeoStatus {
  if (window.isSecureContext === false) {
    return 'insecure';
  }
  if (
    typeof navigator === 'undefined' ||
    !navigator.geolocation ||
    typeof navigator.geolocation.getCurrentPosition !== 'function'
  ) {
    return 'unsupported';
  }
  return 'locating';
}

/**
 * Progressive geolocation: a fast coarse fix renders hospital results, then a
 * high-accuracy watch refines distance/accuracy for a bounded window without
 * ever blocking the emergency path behind a hard timeout.
 */
export function useGeolocation(): UseGeolocationResult {
  const [status, setStatus] = useState<GeoStatus>(() => initialStatus());
  const [source, setSource] = useState<LocationSource>('none');
  const [coords, setCoords] = useState<GeolocationFix | null>(null);
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [selectedCity, setSelectedCity] = useState<FlatCity | null>(null);

  const runSequenceRef = useRef(0);
  const activeRunRef = useRef<ActiveRun | null>(null);
  const hasFixRef = useRef(false);
  const phaseRef = useRef<'none' | 'coarse' | 'refined'>('none');
  const lastUpdateAtRef = useRef(0);
  const coordsRef = useRef<GeolocationFix | null>(null);

  const cancelActiveRun = useCallback(() => {
    const run = activeRunRef.current;
    if (!run) {
      return;
    }
    run.stopped = true;
    if (run.refineEndTimer !== null) {
      window.clearTimeout(run.refineEndTimer);
      run.refineEndTimer = null;
    }
    if (run.watchId !== null) {
      try {
        if (typeof navigator.geolocation?.clearWatch === 'function') {
          navigator.geolocation.clearWatch(run.watchId);
        }
      } catch {
        // Clearing a stale watch must never break cleanup or a retry.
      }
      run.watchId = null;
    }
    activeRunRef.current = null;
  }, []);

  const resetFixState = useCallback(() => {
    coordsRef.current = null;
    hasFixRef.current = false;
    phaseRef.current = 'none';
    lastUpdateAtRef.current = 0;
    setCoords(null);
    setAccuracyM(null);
    setSource('none');
  }, []);

  const startGps = useCallback(() => {
    cancelActiveRun();
    resetFixState();
    setSelectedCity(null);
    setStatus(initialStatus());

    if (window.isSecureContext === false) {
      return;
    }

    const geo = navigator.geolocation;
    if (!geo || typeof geo.getCurrentPosition !== 'function') {
      return;
    }

    const run: ActiveRun = {
      id: runSequenceRef.current + 1,
      stopped: false,
      watchId: null,
      refineEndTimer: null,
    };
    runSequenceRef.current = run.id;
    activeRunRef.current = run;

    const isActive = (): boolean =>
      activeRunRef.current === run && !run.stopped;

    const commitFix = (
      position: GeolocationPosition,
      phase: 'coarse' | 'refined',
    ): void => {
      const next: GeolocationFix = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };
      coordsRef.current = next;
      hasFixRef.current = true;
      phaseRef.current = phase;
      lastUpdateAtRef.current = Date.now();
      setCoords(next);
      setAccuracyM(
        Number.isFinite(position.coords.accuracy)
          ? position.coords.accuracy
          : null,
      );
      setSource('gps');
      setStatus(phase);
    };

    const stopWatch = (): void => {
      if (run.watchId !== null) {
        try {
          if (typeof geo.clearWatch === 'function') {
            geo.clearWatch(run.watchId);
          }
        } catch {
          // A failed clearWatch must not block the refined state.
        }
        run.watchId = null;
      }
    };

    const finishWith = (next: GeoStatus): void => {
      run.stopped = true;
      stopWatch();
      if (run.refineEndTimer !== null) {
        window.clearTimeout(run.refineEndTimer);
        run.refineEndTimer = null;
      }
      activeRunRef.current = null;
      resetFixState();
      setStatus(next);
    };

    // Best-effort early denied detection; the position callback remains the
    // authoritative fallback when the Permissions API is unavailable.
    try {
      const permissions = navigator.permissions;
      if (permissions && typeof permissions.query === 'function') {
        permissions
          .query({ name: 'geolocation' })
          .then((result) => {
            if (result.state === 'denied' && isActive()) {
              finishWith('denied');
            }
          })
          .catch(() => {
            // Permission query is advisory only.
          });
      }
    } catch {
      // Legacy browsers can throw synchronously; ignore.
    }

    // Bounded refine window. If no fix arrives at all, this is the only timer
    // that decides the outcome, so a slow GPS never fails at 4 seconds.
    run.refineEndTimer = window.setTimeout(() => {
      if (!isActive()) {
        return;
      }
      stopWatch();
      run.refineEndTimer = null;
      if (hasFixRef.current) {
        phaseRef.current = 'refined';
        setStatus('refined');
        return;
      }
      finishWith('timeout');
    }, TIMINGS_MS.gpsRefineWindow);

    if (typeof geo.watchPosition === 'function') {
      try {
        run.watchId = geo.watchPosition(
          (position) => {
            if (!isActive()) {
              return;
            }
            if (phaseRef.current === 'none') {
              commitFix(position, 'coarse');
              return;
            }
            const elapsed = Date.now() - lastUpdateAtRef.current;
            if (elapsed < TIMINGS_MS.gpsRefineMinUpdateInterval) {
              return;
            }
            commitFix(position, 'refined');
          },
          (error) => {
            if (!isActive() || hasFixRef.current) {
              return;
            }
            if (error.code === 1) {
              finishWith('denied');
            } else if (error.code === 2) {
              finishWith('unavailable');
            }
            // A watch timeout keeps waiting until the refine window closes.
          },
          REFINE_OPTIONS,
        );
      } catch {
        // Watch is an enhancement; the coarse probe can still deliver results.
      }
    }

    try {
      geo.getCurrentPosition(
        (position) => {
          if (!isActive() || phaseRef.current === 'refined') {
            return;
          }
          commitFix(position, 'coarse');
        },
        (error) => {
          if (!isActive() || hasFixRef.current) {
            return;
          }
          if (error.code === 1) {
            finishWith('denied');
          } else if (error.code === 2) {
            finishWith('unavailable');
          }
          // COARSE timeout: the watch and refine window take over.
        },
        COARSE_OPTIONS,
      );
    } catch {
      // Synchronous geolocation failures leave the refine timer in charge.
    }
  }, [cancelActiveRun, resetFixState]);

  useEffect(() => {
    // Defer the initial probe by one task so the geolocation subscription does
    // not cascade state synchronously during the mount effect.
    const startTimer = window.setTimeout(() => {
      startGps();
    }, 0);
    return () => {
      window.clearTimeout(startTimer);
      cancelActiveRun();
    };
  }, [cancelActiveRun, startGps]);

  const selectCity = useCallback(
    (cityId: string) => {
      const city = getCityById(cityId);
      if (!city) {
        return;
      }
      cancelActiveRun();
      resetFixState();
      setSelectedCity(city);
      setSource('manual');
      setStatus('manual');
      saveLastCityId(city.id);
    },
    [cancelActiveRun, resetFixState],
  );

  const useMyLocation = useCallback(() => {
    startGps();
  }, [startGps]);

  return {
    status,
    source,
    coords,
    accuracyM,
    selectedCity,
    selectCity,
    useMyLocation,
    retry: useMyLocation,
  };
}
