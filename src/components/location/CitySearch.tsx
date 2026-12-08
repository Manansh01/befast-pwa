import { useMemo, useState } from 'react';
import { LocateFixed, Search } from 'lucide-react';
import { I18N } from '../../data/i18n';
import {
  DEFAULT_CITY_ID,
  getCityById,
  getCitySubtitle,
  getLocalizedCityName,
  searchCities,
} from '../../data/locations';
import type { FlatCity } from '../../types/location';
import type { Language } from '../../types/stroke';

interface CitySearchProps {
  language: Language;
  selectedCity: FlatCity | null;
  recentCityId: string | null;
  onSelectCity: (cityId: string) => void;
  onUseMyLocation: () => void;
}

const chipClass =
  'inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] px-3.5 py-2 text-[20px] font-bold leading-tight text-[var(--color-text)] cursor-pointer transition-colors hover:border-[var(--color-border)] active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]';

/**
 * Single-field emergency city fallback. Results appear as the user types and
 * every row includes district/state context so names like "Aurangabad" do not
 * become ambiguous.
 */
export function CitySearch({
  language,
  selectedCity,
  recentCityId,
  onSelectCity,
  onUseMyLocation,
}: CitySearchProps) {
  const copy = I18N[language];
  const [query, setQuery] = useState('');

  const results = useMemo(
    () => searchCities(query, language),
    [query, language],
  );
  const recentCity = recentCityId ? getCityById(recentCityId) : null;
  const puneCity = getCityById(DEFAULT_CITY_ID);
  const trimmedQuery = query.trim();

  const handleSelect = (cityId: string) => {
    setQuery('');
    onSelectCity(cityId);
  };

  return (
    <div className="flex flex-col gap-3">
      <label
        htmlFor="city-search-input"
        className="text-[20px] font-semibold text-[var(--color-text)]"
      >
        {copy.location.searchLabel}
      </label>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--color-text-muted)]"
          aria-hidden="true"
        />
        <input
          id="city-search-input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={copy.location.searchPlaceholder}
          autoComplete="off"
          enterKeyHint="search"
          className="w-full min-h-[52px] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] pl-11 pr-3 py-2 text-[20px] font-medium text-[var(--color-text)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
        />
      </div>

      {trimmedQuery.length > 0 && results.length > 0 && (
        <ul
          id="city-search-results"
          aria-label={copy.location.resultsLabel}
          className="m-0 flex list-none flex-col gap-2 p-0"
        >
          {results.map((city) => (
            <li key={city.id}>
              <button
                type="button"
                onClick={() => handleSelect(city.id)}
                className="w-full min-h-[56px] rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] px-3 py-2 text-left cursor-pointer active:bg-[var(--color-surface)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
              >
                <span className="block text-[20px] font-bold leading-snug text-[var(--color-text)]">
                  {getLocalizedCityName(city, language)}
                </span>
                <span className="block text-[20px] font-medium leading-snug text-[var(--color-text-muted)]">
                  {getCitySubtitle(city, language)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {trimmedQuery.length > 0 && results.length === 0 && (
        <p
          role="status"
          className="m-0 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] p-3 text-[20px] font-medium text-[var(--color-text-muted)]"
        >
          {copy.location.noResults}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onUseMyLocation} className={chipClass}>
          <LocateFixed className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{copy.location.useMyLocation}</span>
        </button>

        {puneCity && puneCity.id !== selectedCity?.id && (
          <button
            type="button"
            onClick={() => handleSelect(puneCity.id)}
            className={chipClass}
          >
            {copy.location.puneChip}
          </button>
        )}

        {recentCity &&
          recentCity.id !== selectedCity?.id &&
          recentCity.id !== puneCity?.id && (
            <button
              type="button"
              onClick={() => handleSelect(recentCity.id)}
              className={chipClass}
            >
              {copy.location.recentCityChip}:{' '}
              {getLocalizedCityName(recentCity, language)}
            </button>
          )}
      </div>

      {selectedCity && (
        <p className="m-0 text-[20px] font-medium leading-snug text-[var(--color-text-muted)]">
          {copy.location.selectedCityLabel}:{' '}
          <strong className="text-[var(--color-text)]">
            {getLocalizedCityName(selectedCity, language)}
          </strong>{' '}
          · {getCitySubtitle(selectedCity, language)}
        </p>
      )}
    </div>
  );
}
