import rawLocations from './locations.json';
import { CITY_SEARCH_RESULT_LIMIT, STORAGE_KEYS } from '../constants/app';
import type { Language } from '../types/stroke';
import type {
  CityLocality,
  CityRecord,
  DistrictOption,
  DistrictRecord,
  FlatCity,
  LocationsDataset,
  StateOption,
  StateRecord,
} from '../types/location';
import { LOCALE_COLLATE_MAP, pickLocalizedText } from '../utils/localize';
import {
  readStorageItem,
  removeStorageItem,
  writeStorageItem,
} from '../utils/storage';

/** Canonical offline-bundled India state/district/city catalog. */
export const LOCATIONS = rawLocations as LocationsDataset;

/** Default city used when no location signal is available (bundled hospital data). */
export const DEFAULT_CITY_ID = 'pune';

function buildFlatCities(): FlatCity[] {
  const flat: FlatCity[] = [];
  for (const state of LOCATIONS.states) {
    for (const district of state.districts) {
      for (const city of district.cities) {
        flat.push({
          id: city.id,
          en: city.en,
          lat: city.lat,
          lng: city.lng,
          hasHospitalData: city.hasHospitalData === true,
          localities: city.localities ?? [],
          stateCode: state.code,
          stateEn: state.en,
          districtCode: district.code,
          districtEn: district.en,
          ...(city.hi ? { hi: city.hi } : {}),
          ...(city.mr ? { mr: city.mr } : {}),
          ...(state.hi ? { stateHi: state.hi } : {}),
          ...(state.mr ? { stateMr: state.mr } : {}),
          ...(district.hi ? { districtHi: district.hi } : {}),
          ...(district.mr ? { districtMr: district.mr } : {}),
        });
      }
    }
  }
  return flat;
}

/** Every city in the bundled catalog, flattened with parent labels. */
export const ALL_CITIES: readonly FlatCity[] = buildFlatCities();

const CITY_BY_ID = new Map<string, FlatCity>(
  ALL_CITIES.map((city) => [city.id, city]),
);

interface SearchIndexEntry {
  city: FlatCity;
  cityTerms: string[];
  parentTerms: string[];
}

function normalizeTerm(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function buildSearchIndex(): SearchIndexEntry[] {
  return ALL_CITIES.map((city) => {
    const cityTerms = [city.en, city.hi, city.mr, city.id.replace(/-/g, ' ')]
      .filter((term): term is string => typeof term === 'string')
      .map(normalizeTerm)
      .filter((term) => term.length > 0);

    const parentTerms = [
      city.districtEn,
      city.districtHi,
      city.districtMr,
      city.stateEn,
      city.stateHi,
      city.stateMr,
    ]
      .filter((term): term is string => typeof term === 'string')
      .map(normalizeTerm)
      .filter((term) => term.length > 0);

    return { city, cityTerms, parentTerms };
  });
}

const SEARCH_INDEX = buildSearchIndex();

/** Looks up a flattened city record by stable id. */
export function getCityById(cityId: string): FlatCity | null {
  return CITY_BY_ID.get(cityId) ?? null;
}

/** Resolves a city's localized display name with English fallback. */
export function getLocalizedCityName(
  city: Pick<CityRecord, 'en' | 'hi' | 'mr'>,
  language: Language,
): string {
  return pickLocalizedText(city.en, city.hi, city.mr, language);
}

/** Resolves a state's localized display name with English fallback. */
export function getLocalizedStateName(
  state: Pick<StateRecord, 'en' | 'hi' | 'mr'>,
  language: Language,
): string {
  return pickLocalizedText(state.en, state.hi, state.mr, language);
}

/** Resolves a district's localized display name with English fallback. */
export function getLocalizedDistrictName(
  district: Pick<DistrictRecord, 'en' | 'hi' | 'mr'>,
  language: Language,
): string {
  return pickLocalizedText(district.en, district.hi, district.mr, language);
}

/** Resolves a locality's localized display name with English fallback. */
export function getLocalizedLocalityName(
  locality: Pick<CityLocality, 'en' | 'hi' | 'mr'>,
  language: Language,
): string {
  return pickLocalizedText(locality.en, locality.hi, locality.mr, language);
}

/** Localized "District · State" subtitle for a city search result. */
export function getCitySubtitle(city: FlatCity, language: Language): string {
  const district = pickLocalizedText(
    city.districtEn,
    city.districtHi,
    city.districtMr,
    language,
  );
  const state = pickLocalizedText(
    city.stateEn,
    city.stateHi,
    city.stateMr,
    language,
  );
  return `${district} · ${state}`;
}

/** Localized "City, State" single-line label used by chips and summaries. */
export function getCitySearchLabel(city: FlatCity, language: Language): string {
  const cityName = pickLocalizedText(city.en, city.hi, city.mr, language);
  const stateName = pickLocalizedText(
    city.stateEn,
    city.stateHi,
    city.stateMr,
    language,
  );
  return `${cityName}, ${stateName}`;
}

/** Sorted state options for the optional browse disclosure. */
export function getStates(language: Language): StateOption[] {
  const locale = LOCALE_COLLATE_MAP[language];
  return LOCATIONS.states
    .map((state) => ({
      code: state.code,
      label: getLocalizedStateName(state, language),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

/** Sorted district options for one state, or an empty list for unknown states. */
export function getDistricts(
  stateCode: string,
  language: Language,
): DistrictOption[] {
  const state = LOCATIONS.states.find((entry) => entry.code === stateCode);
  if (!state) {
    return [];
  }
  const locale = LOCALE_COLLATE_MAP[language];
  return state.districts
    .map((district) => ({
      code: district.code,
      label: getLocalizedDistrictName(district, language),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

/** Sorted cities within a state/district pair, or an empty list if unknown. */
export function getCitiesInDistrict(
  stateCode: string,
  districtCode: string,
  language: Language,
): FlatCity[] {
  const locale = LOCALE_COLLATE_MAP[language];
  return ALL_CITIES.filter(
    (city) =>
      city.stateCode === stateCode && city.districtCode === districtCode,
  ).sort((a, b) =>
    pickLocalizedText(a.en, a.hi, a.mr, language).localeCompare(
      pickLocalizedText(b.en, b.hi, b.mr, language),
      locale,
    ),
  );
}

/**
 * Instant city search across English, Hindi, and Marathi labels plus parent
 * district/state names. Prefix matches rank above substring matches.
 */
export function searchCities(
  query: string,
  language: Language,
  limit: number = CITY_SEARCH_RESULT_LIMIT,
): FlatCity[] {
  const needle = normalizeTerm(query);
  if (needle.length === 0 || limit <= 0) {
    return [];
  }

  const locale = LOCALE_COLLATE_MAP[language];
  const scored: Array<{ city: FlatCity; score: number }> = [];

  for (const entry of SEARCH_INDEX) {
    let bestScore = Number.POSITIVE_INFINITY;
    for (const term of entry.cityTerms) {
      if (term.startsWith(needle)) {
        bestScore = 0;
        break;
      }
      if (term.includes(needle) && bestScore > 1) {
        bestScore = 1;
      }
    }
    if (bestScore > 1) {
      for (const term of entry.parentTerms) {
        if (term.startsWith(needle) && bestScore > 2) {
          bestScore = 2;
        }
        if (term.includes(needle) && bestScore > 3) {
          bestScore = 3;
        }
      }
    }
    if (bestScore !== Number.POSITIVE_INFINITY) {
      scored.push({ city: entry.city, score: bestScore });
    }
  }

  scored.sort((a, b) => {
    if (a.score !== b.score) {
      return a.score - b.score;
    }
    const labelA = pickLocalizedText(a.city.en, a.city.hi, a.city.mr, language);
    const labelB = pickLocalizedText(b.city.en, b.city.hi, b.city.mr, language);
    const byLabel = labelA.localeCompare(labelB, locale);
    if (byLabel !== 0) {
      return byLabel;
    }
    const stateA = pickLocalizedText(
      a.city.stateEn,
      a.city.stateHi,
      a.city.stateMr,
      language,
    );
    const stateB = pickLocalizedText(
      b.city.stateEn,
      b.city.stateHi,
      b.city.stateMr,
      language,
    );
    return stateA.localeCompare(stateB, locale);
  });

  return scored.slice(0, limit).map((entry) => entry.city);
}

/** Optimistic localities (e.g. Pune neighbourhood chips) for a city. */
export function getCityLocalities(cityId: string): readonly CityLocality[] {
  return CITY_BY_ID.get(cityId)?.localities ?? [];
}

/** Restores the last explicitly selected city if it still exists in the catalog. */
export function getLastCityId(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const stored = readStorageItem(STORAGE_KEYS.lastCity);
  if (!stored) {
    return null;
  }
  return CITY_BY_ID.has(stored) ? stored : null;
}

/** Persists the last explicitly selected city; returns whether it succeeded. */
export function saveLastCityId(cityId: string): boolean {
  if (!CITY_BY_ID.has(cityId)) {
    return false;
  }
  return writeStorageItem(STORAGE_KEYS.lastCity, cityId);
}

/** Clears the persisted city preference. */
export function clearLastCityId(): boolean {
  return removeStorageItem(STORAGE_KEYS.lastCity);
}
