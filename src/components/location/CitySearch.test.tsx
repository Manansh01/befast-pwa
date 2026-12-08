// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCityById } from '../../data/locations';
import { CitySearch } from './CitySearch';

function renderSearch(
  overrides: Partial<Parameters<typeof CitySearch>[0]> = {},
) {
  const onSelectCity = vi.fn();
  const onUseMyLocation = vi.fn();
  render(
    <CitySearch
      language="en"
      selectedCity={null}
      recentCityId={null}
      onSelectCity={onSelectCity}
      onUseMyLocation={onUseMyLocation}
      {...overrides}
    />,
  );
  return { onSelectCity, onUseMyLocation };
}

describe('CitySearch', () => {
  afterEach(() => {
    cleanup();
  });

  it('selects a city from results and clears the query', () => {
    const { onSelectCity } = renderSearch();

    const input = screen.getByRole('searchbox', {
      name: 'Search your city',
    }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'pune' } });

    const results = screen.getByRole('list', { name: 'City suggestions' });
    fireEvent.click(within(results).getByRole('button', { name: /^PunePune/ }));

    expect(onSelectCity).toHaveBeenCalledWith('pune');
    expect(input.value).toBe('');
  });

  it('shows an empty state and never renders an empty list', () => {
    renderSearch();

    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search your city' }),
      { target: { value: 'zzzzzz' } },
    );

    expect(
      screen.getByText('No matching city — try another spelling'),
    ).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'City suggestions' })).toBeNull();
  });

  it('offers a last-used chip and the my-location action', () => {
    const { onSelectCity, onUseMyLocation } = renderSearch({
      recentCityId: 'mumbai',
    });

    fireEvent.click(screen.getByRole('button', { name: /Last used: Mumbai/ }));
    expect(onSelectCity).toHaveBeenCalledWith('mumbai');

    fireEvent.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(onUseMyLocation).toHaveBeenCalledTimes(1);
  });

  it('summarizes the selected city with district and state context', () => {
    renderSearch({ selectedCity: getCityById('pune') });

    expect(screen.getByText(/Selected city:/).textContent).toContain(
      'Selected city: Pune · Pune · Maharashtra',
    );
    expect(screen.queryByRole('button', { name: 'Pune' })).toBeNull();
  });
});
