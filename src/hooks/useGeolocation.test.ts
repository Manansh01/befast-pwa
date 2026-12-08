// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIMINGS_MS } from '../constants/app';
import { getLastCityId } from '../data/locations';
import { useGeolocation } from './useGeolocation';

interface GeoMock {
  getCurrentPosition: ReturnType<typeof vi.fn>;
  watchPosition: ReturnType<typeof vi.fn>;
  clearWatch: ReturnType<typeof vi.fn>;
  emitCoarseSuccess: (position: GeolocationPosition) => void;
  emitCoarseError: (code: number) => void;
  emitWatchSuccess: (position: GeolocationPosition) => void;
  emitWatchError: (code: number) => void;
}

function makePosition(
  lat: number,
  lng: number,
  accuracy: number,
): GeolocationPosition {
  return {
    coords: {
      latitude: lat,
      longitude: lng,
      accuracy,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
    timestamp: Date.now(),
  } as GeolocationPosition;
}

function makeError(code: number): GeolocationPositionError {
  return {
    code,
    message: `error-${code}`,
    PERMISSION_DENIED: 1,
    POSITION_UNAVAILABLE: 2,
    TIMEOUT: 3,
  } as GeolocationPositionError;
}

interface InstallOptions {
  autoCoarse?: GeolocationPosition;
  autoCoarseErrorCode?: number;
  withWatch?: boolean;
}

function installGeolocation(options: InstallOptions = {}): GeoMock {
  let coarseSuccess: PositionCallback | null = null;
  let coarseError: PositionErrorCallback | null = null;
  let watchSuccess: PositionCallback | null = null;
  let watchError: PositionErrorCallback | null = null;

  const getCurrentPosition = vi.fn(
    (success: PositionCallback, error?: PositionErrorCallback) => {
      coarseSuccess = success;
      coarseError = error ?? null;
      if (options.autoCoarse) {
        success(options.autoCoarse);
      } else if (options.autoCoarseErrorCode !== undefined) {
        error?.(makeError(options.autoCoarseErrorCode));
      }
    },
  );

  const watchPosition = vi.fn(
    (success: PositionCallback, error?: PositionErrorCallback) => {
      watchSuccess = success;
      watchError = error ?? null;
      return 7;
    },
  );

  const clearWatch = vi.fn();

  const geo: Geolocation = {
    getCurrentPosition,
    ...(options.withWatch === false ? {} : { watchPosition, clearWatch }),
  } as unknown as Geolocation;

  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    writable: true,
    value: geo,
  });

  return {
    getCurrentPosition,
    watchPosition,
    clearWatch,
    emitCoarseSuccess: (position) => coarseSuccess?.(position),
    emitCoarseError: (code) => coarseError?.(makeError(code)),
    emitWatchSuccess: (position) => watchSuccess?.(position),
    emitWatchError: (code) => watchError?.(makeError(code)),
  };
}

const originalGeoDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  'geolocation',
);
const originalPermissionsDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  'permissions',
);
const originalSecureDescriptor = Object.getOwnPropertyDescriptor(
  window,
  'isSecureContext',
);

function setSecureContext(value: boolean): void {
  Object.defineProperty(window, 'isSecureContext', {
    configurable: true,
    writable: true,
    value,
  });
}

function restoreProperty(
  target: object,
  key: string,
  descriptor: PropertyDescriptor | undefined,
): void {
  if (descriptor) {
    Object.defineProperty(target, key, descriptor);
  } else {
    Reflect.deleteProperty(target, key);
  }
}

function renderGeolocation() {
  const rendered = renderHook(() => useGeolocation());
  act(() => {
    vi.advanceTimersByTime(0);
  });
  return rendered;
}

describe('useGeolocation progressive fix', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    setSecureContext(true);

    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        get length() {
          return store.size;
        },
        clear: () => store.clear(),
        getItem: (key: string) =>
          store.has(key) ? (store.get(key) ?? null) : null,
        key: (index: number) => Array.from(store.keys())[index] ?? null,
        removeItem: (key: string) => store.delete(key),
        setItem: (key: string, value: string) => store.set(key, value),
      },
    });

    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      writable: true,
      value: undefined,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreProperty(navigator, 'geolocation', originalGeoDescriptor);
    restoreProperty(navigator, 'permissions', originalPermissionsDescriptor);
    restoreProperty(window, 'isSecureContext', originalSecureDescriptor);
  });

  it('renders a coarse fix immediately, then refines without changing status early', () => {
    const geo = installGeolocation({
      autoCoarse: makePosition(18.52, 73.85, 1200),
    });
    const { result } = renderGeolocation();

    expect(result.current.status).toBe('coarse');
    expect(result.current.source).toBe('gps');
    expect(result.current.coords).toEqual({ lat: 18.52, lng: 73.85 });
    expect(result.current.accuracyM).toBe(1200);
    expect(result.current.selectedCity).toBeNull();

    act(() => {
      vi.advanceTimersByTime(2000);
      geo.emitWatchSuccess(makePosition(18.521, 73.851, 18));
    });

    expect(result.current.status).toBe('refined');
    expect(result.current.accuracyM).toBe(18);
    expect(result.current.coords).toEqual({ lat: 18.521, lng: 73.851 });
  });

  it('waits past 4s for a slow watch fix and never reports unavailable prematurely', () => {
    const geo = installGeolocation();
    const { result } = renderGeolocation();

    expect(result.current.status).toBe('locating');

    act(() => {
      vi.advanceTimersByTime(4000);
      geo.emitCoarseError(3);
    });
    expect(result.current.status).toBe('locating');

    act(() => {
      vi.advanceTimersByTime(5000);
      geo.emitWatchSuccess(makePosition(18.52, 73.85, 25));
    });
    expect(result.current.status).toBe('coarse');
    expect(result.current.source).toBe('gps');

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.status).toBe('refined');
  });

  it('reports timeout only after the full refine window when no fix arrives', () => {
    installGeolocation();
    const { result } = renderGeolocation();

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(result.current.status).toBe('locating');

    act(() => {
      vi.advanceTimersByTime(TIMINGS_MS.gpsRefineWindow - 4000);
    });
    expect(result.current.status).toBe('timeout');
    expect(result.current.source).toBe('none');
    expect(result.current.coords).toBeNull();
  });

  it('maps permission denial and position-unavailable to distinct states', () => {
    installGeolocation({ autoCoarseErrorCode: 1 });
    const denied = renderGeolocation();
    expect(denied.result.current.status).toBe('denied');
    expect(denied.result.current.source).toBe('none');
    denied.unmount();

    installGeolocation({ autoCoarseErrorCode: 2 });
    const unavailable = renderGeolocation();
    expect(unavailable.result.current.status).toBe('unavailable');
  });

  it('uses the Permissions API for early denied detection', async () => {
    installGeolocation();
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      writable: true,
      value: {
        query: vi.fn().mockResolvedValue({ state: 'denied' }),
      },
    });

    const { result } = renderGeolocation();
    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.status).toBe('denied');
  });

  it('never calls geolocation in an insecure context', () => {
    setSecureContext(false);
    const geo = installGeolocation();
    const { result } = renderGeolocation();

    expect(result.current.status).toBe('insecure');
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
    expect(geo.watchPosition).not.toHaveBeenCalled();
  });

  it('reports unsupported when the geolocation API is missing', () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: undefined,
    });
    const { result } = renderGeolocation();
    expect(result.current.status).toBe('unsupported');
  });

  it('lets a manual city override GPS and lets useMyLocation restart it', () => {
    const geo = installGeolocation({
      autoCoarse: makePosition(18.52, 73.85, 50),
    });
    const { result } = renderGeolocation();

    act(() => {
      result.current.selectCity('mumbai');
    });

    expect(result.current.status).toBe('manual');
    expect(result.current.source).toBe('manual');
    expect(result.current.selectedCity?.id).toBe('mumbai');
    expect(result.current.coords).toBeNull();
    expect(geo.clearWatch).toHaveBeenCalledWith(7);
    expect(getLastCityId()).toBe('mumbai');

    act(() => {
      result.current.selectCity('does-not-exist');
    });
    expect(result.current.selectedCity?.id).toBe('mumbai');

    act(() => {
      result.current.useMyLocation();
    });
    expect(result.current.status).toBe('coarse');
    expect(result.current.selectedCity).toBeNull();
    expect(result.current.source).toBe('gps');
    expect(geo.getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it('throttles high-frequency watch updates to avoid render churn', () => {
    const geo = installGeolocation({
      autoCoarse: makePosition(18.52, 73.85, 500),
    });
    const { result } = renderGeolocation();

    act(() => {
      vi.advanceTimersByTime(1000);
      geo.emitWatchSuccess(makePosition(18.521, 73.851, 20));
    });
    expect(result.current.accuracyM).toBe(500);
    expect(result.current.status).toBe('coarse');

    act(() => {
      vi.advanceTimersByTime(600);
      geo.emitWatchSuccess(makePosition(18.522, 73.852, 12));
    });
    expect(result.current.accuracyM).toBe(12);
    expect(result.current.status).toBe('refined');
  });

  it('handles watch errors before a fix and ignores them after one', () => {
    const geo = installGeolocation();
    const first = renderGeolocation();
    act(() => {
      geo.emitWatchError(2);
    });
    expect(first.result.current.status).toBe('unavailable');
    first.unmount();

    const secondGeo = installGeolocation({
      autoCoarse: makePosition(18.52, 73.85, 40),
    });
    const second = renderGeolocation();
    act(() => {
      secondGeo.emitWatchError(3);
    });
    expect(second.result.current.status).toBe('coarse');
  });

  it('falls back to the coarse probe when watchPosition is unavailable', () => {
    installGeolocation({
      autoCoarse: makePosition(18.52, 73.85, 60),
      withWatch: false,
    });
    const { result } = renderGeolocation();
    expect(result.current.status).toBe('coarse');

    act(() => {
      vi.advanceTimersByTime(TIMINGS_MS.gpsRefineWindow);
    });
    expect(result.current.status).toBe('refined');
  });

  it('maps a watch permission denial to denied before any fix', () => {
    const geo = installGeolocation();
    const { result } = renderGeolocation();
    act(() => {
      geo.emitWatchError(1);
    });
    expect(result.current.status).toBe('denied');
    expect(result.current.source).toBe('none');
  });

  it('keeps an existing fix when a later coarse probe fails', () => {
    const geo = installGeolocation({
      autoCoarse: makePosition(18.52, 73.85, 50),
    });
    const { result } = renderGeolocation();
    act(() => {
      geo.emitCoarseError(1);
    });
    expect(result.current.status).toBe('coarse');
    expect(result.current.coords).toEqual({ lat: 18.52, lng: 73.85 });
  });

  it('does not let a late coarse fix regress a refined result', () => {
    const geo = installGeolocation();
    const { result } = renderGeolocation();

    act(() => {
      geo.emitWatchSuccess(makePosition(18.52, 73.85, 20));
    });
    act(() => {
      vi.advanceTimersByTime(2000);
      geo.emitWatchSuccess(makePosition(18.521, 73.851, 10));
    });
    const refinedCoords = result.current.coords;
    expect(result.current.status).toBe('refined');

    act(() => {
      geo.emitCoarseSuccess(makePosition(18.1, 73.1, 2000));
    });
    expect(result.current.coords).toEqual(refinedCoords);
    expect(result.current.status).toBe('refined');
  });

  it('treats a non-finite accuracy as unknown and survives clearWatch failures', () => {
    let watchSuccess: PositionCallback | null = null;
    const clearWatch = vi.fn(() => {
      throw new Error('watch already gone');
    });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) =>
          success(makePosition(18.52, 73.85, Number.NaN)),
        watchPosition: (success: PositionCallback) => {
          watchSuccess = success;
          return 9;
        },
        clearWatch,
      } as unknown as Geolocation,
    });

    const { result } = renderGeolocation();
    expect(result.current.accuracyM).toBeNull();
    expect(result.current.status).toBe('coarse');

    act(() => {
      vi.advanceTimersByTime(TIMINGS_MS.gpsRefineWindow);
    });
    expect(clearWatch).toHaveBeenCalledWith(9);
    expect(result.current.status).toBe('refined');
    expect(watchSuccess).not.toBeNull();
  });

  it('survives clearWatch throwing during a manual override', () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) =>
          success(makePosition(18.52, 73.85, 40)),
        watchPosition: () => 11,
        clearWatch: () => {
          throw new Error('cannot clear');
        },
      } as unknown as Geolocation,
    });

    const { result } = renderGeolocation();
    act(() => {
      result.current.selectCity('pune');
    });
    expect(result.current.status).toBe('manual');
    expect(result.current.selectedCity?.id).toBe('pune');
  });

  it('treats permission-query throws and rejections as advisory', async () => {
    installGeolocation();
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      writable: true,
      value: {
        query: () => {
          throw new Error('permissions unavailable');
        },
      },
    });
    const first = renderGeolocation();
    expect(first.result.current.status).toBe('locating');
    first.unmount();

    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      writable: true,
      value: {
        query: vi.fn().mockRejectedValue(new Error('denied by policy')),
      },
    });
    const second = renderGeolocation();
    await act(async () => {
      await Promise.resolve();
    });
    expect(second.result.current.status).toBe('locating');
  });

  it('handles synchronous geolocation throws and still times out cleanly', () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: {
        getCurrentPosition: () => {
          throw new Error('blocked');
        },
        watchPosition: () => {
          throw new Error('blocked');
        },
        clearWatch: vi.fn(),
      } as unknown as Geolocation,
    });

    const { result } = renderGeolocation();
    expect(result.current.status).toBe('locating');
    act(() => {
      vi.advanceTimersByTime(TIMINGS_MS.gpsRefineWindow);
    });
    expect(result.current.status).toBe('timeout');
  });

  it('ignores stale callbacks after unmount', () => {
    const geo = installGeolocation();
    const { unmount } = renderGeolocation();
    unmount();

    act(() => {
      geo.emitCoarseSuccess(makePosition(18.52, 73.85, 30));
      geo.emitCoarseError(1);
      geo.emitWatchSuccess(makePosition(18.52, 73.85, 10));
      geo.emitWatchError(2);
      vi.advanceTimersByTime(TIMINGS_MS.gpsRefineWindow);
    });
  });

  it('clears the watch on unmount', () => {
    const geo = installGeolocation();
    const { unmount } = renderGeolocation();
    unmount();
    expect(geo.clearWatch).toHaveBeenCalledWith(7);
  });
});
