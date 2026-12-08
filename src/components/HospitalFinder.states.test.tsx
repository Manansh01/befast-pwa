// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://localhost/" }
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIMINGS_MS } from '../constants/app';
import { HospitalFinder } from './HospitalFinder';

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

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (key: string) => store.get(key) ?? null,
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      removeItem: (key: string) => store.delete(key),
      setItem: (key: string, value: string) => store.set(key, value),
    },
  });
}

function renderFinder() {
  render(<HospitalFinder language="en" />);
  act(() => {
    vi.advanceTimersByTime(0);
  });
}

const originalGeoDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  'geolocation',
);
const originalSecureDescriptor = Object.getOwnPropertyDescriptor(
  window,
  'isSecureContext',
);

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

describe('HospitalFinder GPS states', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    installMemoryStorage();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    restoreProperty(navigator, 'geolocation', originalGeoDescriptor);
    restoreProperty(window, 'isSecureContext', originalSecureDescriptor);
  });

  it('renders a coarse GPS fix, refines without reordering, and toggles the list', () => {
    let watchCb: PositionCallback | undefined;
    const clearWatch = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) => {
          success(makePosition(18.5177, 73.9274, 800));
        },
        watchPosition: (success: PositionCallback) => {
          watchCb = success;
          return 4;
        },
        clearWatch,
      } as unknown as Geolocation,
    });

    renderFinder();

    expect(
      screen.getByText('Approximate location — improving accuracy...'),
    ).toBeTruthy();
    expect(screen.getAllByText('Approximate')).toHaveLength(5);
    expect(screen.getAllByRole('article')).toHaveLength(5);
    const coarseOrder = screen
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);

    act(() => {
      vi.advanceTimersByTime(2000);
      watchCb?.(makePosition(18.45, 73.99, 12));
    });

    expect(
      screen.getByText('Sorted by high-accuracy GPS distance'),
    ).toBeTruthy();
    expect(screen.queryByText('Approximate')).toBeNull();
    expect(
      screen
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(coarseOrder);

    act(() => {
      vi.advanceTimersByTime(TIMINGS_MS.gpsWatchTimeout);
    });
    expect(clearWatch).toHaveBeenCalledWith(4);

    fireEvent.click(screen.getByRole('button', { name: 'Show all hospitals' }));
    expect(screen.getAllByRole('article')).toHaveLength(10);

    fireEvent.click(screen.getByRole('button', { name: 'Show Top 5' }));
    expect(screen.getAllByRole('article')).toHaveLength(5);

    fireEvent.click(
      screen.getAllByRole('link', { name: 'Call Emergency Desk' })[0]!,
    );
    expect(screen.getByText('Calling...')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(TIMINGS_MS.callPressedFeedback);
    });
    expect(screen.queryByText('Calling...')).toBeNull();
  });

  it('shows the denied notice, keeps Pune fallback visible, and retries GPS', () => {
    const getCurrentPosition = vi.fn(
      (_success: PositionCallback, error: PositionErrorCallback) => {
        error(makeError(1));
      },
    );
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: { getCurrentPosition } as unknown as Geolocation,
    });

    renderFinder();

    expect(
      screen.getByText(
        'Location permission denied — search your city or tap Retry GPS',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Showing bundled Pune hospitals — search your city for local results',
      ),
    ).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(5);

    fireEvent.click(screen.getByRole('button', { name: 'Retry GPS' }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it('never fails at 4 seconds and only shows timeout after the refine window', () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: {
        getCurrentPosition: vi.fn(),
        watchPosition: vi.fn(() => 1),
        clearWatch: vi.fn(),
      } as unknown as Geolocation,
    });

    renderFinder();

    expect(screen.getByText('Locating you...')).toBeTruthy();
    expect(
      screen.getByRole('searchbox', { name: 'Search your city' }),
    ).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.getByText('Locating you...')).toBeTruthy();
    expect(
      screen.queryByText(
        'Still finding your location — search your city or tap Retry GPS',
      ),
    ).toBeNull();

    act(() => {
      vi.advanceTimersByTime(TIMINGS_MS.gpsRefineWindow - 4000);
    });
    expect(
      screen.getByText(
        'Still finding your location — search your city or tap Retry GPS',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry GPS' })).toBeTruthy();
  });

  it('refuses to call geolocation in an insecure context', () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      writable: true,
      value: false,
    });
    const getCurrentPosition = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: { getCurrentPosition } as unknown as Geolocation,
    });

    renderFinder();

    expect(
      screen.getByText('Location needs HTTPS — search your city below'),
    ).toBeTruthy();
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Retry GPS' })).toBeNull();
  });

  it('explains when the browser cannot share location at all', () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: undefined,
    });

    renderFinder();

    expect(
      screen.getByText(
        'This browser cannot share location — search your city below',
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Use my location' }),
    ).toBeTruthy();
  });
});
