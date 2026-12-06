// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost/" }
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HospitalFinder } from './HospitalFinder';

describe('HospitalFinder area dropdown', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition: (
          _s: PositionCallback,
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
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('places the default "All areas" option first and sorts localized options for hi and mr', () => {
    const { rerender } = render(<HospitalFinder language="en" />);
    const selectEn = screen.getByRole('combobox') as HTMLSelectElement;
    expect(selectEn.options[0]?.value).toBe('');
    expect(selectEn.options[0]?.text).toBe('All areas');

    rerender(<HospitalFinder language="hi" />);
    const selectHi = screen.getByRole('combobox') as HTMLSelectElement;
    expect(selectHi.options[0]?.value).toBe('');
    expect(selectHi.options[0]?.text).toBe('सभी इलाके');
    const hiLabels = Array.from(selectHi.options)
      .slice(1)
      .map((o) => o.text);
    expect(hiLabels).toEqual(
      [...hiLabels].sort((a, b) => a.localeCompare(b, 'hi-IN')),
    );

    rerender(<HospitalFinder language="mr" />);
    const selectMr = screen.getByRole('combobox') as HTMLSelectElement;
    expect(selectMr.options[0]?.value).toBe('');
    expect(selectMr.options[0]?.text).toBe('सर्व परिसर');
    const mrLabels = Array.from(selectMr.options)
      .slice(1)
      .map((o) => o.text);
    expect(mrLabels).toEqual(
      [...mrLabels].sort((a, b) => a.localeCompare(b, 'mr-IN')),
    );
  });
});
