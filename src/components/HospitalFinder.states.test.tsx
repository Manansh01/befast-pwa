// @vitest-environment jsdom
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

describe('HospitalFinder states & interactions', () => {
  const originalGeolocation = navigator.geolocation;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: originalGeolocation,
    });
  });

  it('shows locating status, resolves GPS distance badges, toggles all 10 hospitals, and shows pressed call feedback', () => {
    let successCb: PositionCallback | undefined;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) => {
          successCb = success;
        },
      },
    });

    const onTopHospitalChange = vi.fn();
    render(
      <HospitalFinder
        language="en"
        onTopHospitalChange={onTopHospitalChange}
      />,
    );

    expect(screen.getByText('Locating you...')).toBeTruthy();

    act(() => {
      successCb?.({
        coords: { latitude: 18.5177, longitude: 73.9274 },
      } as GeolocationPosition);
    });

    expect(screen.getByText('Sorted by GPS distance')).toBeTruthy();
    expect(screen.getAllByText(/km away$/).length).toBeGreaterThan(0);
    expect(onTopHospitalChange).toHaveBeenCalled();

    // Expand from 5 to 10 hospitals and collapse back
    const showAllBtn = screen.getByRole('button', {
      name: 'Show All 10 Hospitals',
    });
    fireEvent.click(showAllBtn);
    expect(screen.getAllByRole('article')).toHaveLength(10);

    fireEvent.click(screen.getByRole('button', { name: 'Show Top 5' }));
    expect(screen.getAllByRole('article')).toHaveLength(5);

    // Tap first hospital Call Emergency Desk link -> shows Calling... for 1.2s
    const callLinks = screen.getAllByRole('link', {
      name: 'Call Emergency Desk',
    });
    fireEvent.click(callLinks[0]!);
    expect(screen.getByText('Calling...')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(TIMINGS_MS.callPressedFeedback);
    });
    expect(screen.queryByText('Calling...')).toBeNull();
  });

  it('shows permission-denied message and Retry GPS button on PERMISSION_DENIED', () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (
          _success: PositionCallback,
          error: PositionErrorCallback,
        ) => {
          error({
            code: 1,
            message: 'denied',
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3,
          } as GeolocationPositionError);
        },
      },
    });

    render(<HospitalFinder language="en" />);
    expect(
      screen.getByText(
        'Location permission denied — choose your area or tap Retry GPS',
      ),
    ).toBeTruthy();

    const retryBtn = screen.getByRole('button', { name: 'Retry GPS' });
    fireEvent.click(retryBtn);
    expect(retryBtn).toBeTruthy();
  });
});
