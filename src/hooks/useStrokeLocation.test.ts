// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIMINGS_MS } from '../constants/app';
import { useStrokeLocation } from './useStrokeLocation';

describe('useStrokeLocation hook', () => {
  const originalGeolocation = navigator.geolocation;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: originalGeolocation,
    });
  });

  it('falls back to unavailable after 4s hard timeout when geolocation never responds', () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn(),
      },
    });

    const { result } = renderHook(() => useStrokeLocation());
    expect(result.current.status).toBe('locating');

    act(() => {
      vi.advanceTimersByTime(TIMINGS_MS.gpsHardTimeout);
    });

    expect(result.current.status).toBe('fallback_area');
    expect(result.current.errorReason).toBe('unavailable');
    expect(result.current.locationInput).toEqual({ mode: 'none' });
  });

  it('sets errorReason="denied" on PERMISSION_DENIED and supports retryGps + manual area', () => {
    let callCount = 0;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (
          success: PositionCallback,
          error: PositionErrorCallback,
        ) => {
          callCount += 1;
          if (callCount === 1) {
            error({
              code: 1,
              message: 'User denied',
              PERMISSION_DENIED: 1,
              POSITION_UNAVAILABLE: 2,
              TIMEOUT: 3,
            } as GeolocationPositionError);
          } else {
            success({
              coords: { latitude: 18.52, longitude: 73.85 },
            } as GeolocationPosition);
          }
        },
      },
    });

    const { result } = renderHook(() => useStrokeLocation());
    expect(result.current.status).toBe('fallback_area');
    expect(result.current.errorReason).toBe('denied');

    act(() => {
      result.current.selectManualArea('hadapsar');
    });
    expect(result.current.selectedArea).toBe('hadapsar');
    expect(result.current.locationInput).toEqual({
      mode: 'area',
      area: 'hadapsar',
    });

    act(() => {
      result.current.retryGps();
    });
    expect(result.current.status).toBe('gps_ready');
    expect(result.current.errorReason).toBeNull();
    expect(result.current.locationInput).toEqual({
      mode: 'gps',
      lat: 18.52,
      lng: 73.85,
    });
  });

  it('handles missing geolocation API or synchronous throw without crashing', () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: undefined,
    });

    const { result, unmount } = renderHook(() => useStrokeLocation());
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.status).toBe('fallback_area');
    expect(result.current.errorReason).toBe('unavailable');
    unmount();

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: () => {
          throw new Error('Blocked');
        },
      },
    });

    const second = renderHook(() => useStrokeLocation());
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(second.result.current.status).toBe('fallback_area');
    expect(second.result.current.errorReason).toBe('unavailable');
    second.unmount();
  });
});
