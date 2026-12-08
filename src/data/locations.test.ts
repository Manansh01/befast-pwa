// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ALL_CITIES,
  clearLastCityId,
  DEFAULT_CITY_ID,
  getCitiesInDistrict,
  getCityById,
  getCityLocalities,
  getCitySearchLabel,
  getCitySubtitle,
  getDistricts,
  getLastCityId,
  getLocalizedCityName,
  getLocalizedLocalityName,
  getLocalizedStateName,
  getStates,
  LOCATIONS,
  saveLastCityId,
  searchCities,
} from './locations';

const originalLocalStorage = Object.getOwnPropertyDescriptor(
  window,
  'localStorage',
);

beforeEach(() => {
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
});

afterEach(() => {
  if (originalLocalStorage) {
    Object.defineProperty(window, 'localStorage', originalLocalStorage);
  }
});

describe('locations dataset integrity', () => {
  it('bundles all 28 states and 8 union territories', () => {
    expect(LOCATIONS.version).toBe(1);
    expect(LOCATIONS.states).toHaveLength(36);
    expect(LOCATIONS.states.map((state) => state.code)).toEqual(
      expect.arrayContaining(['MH', 'DL', 'KA', 'TN', 'UP', 'WB', 'JK', 'LA']),
    );
  });

  it('has unique city, state, and district codes', () => {
    const cityIds = ALL_CITIES.map((city) => city.id);
    expect(new Set(cityIds).size).toBe(cityIds.length);

    const stateCodes = LOCATIONS.states.map((state) => state.code);
    expect(new Set(stateCodes).size).toBe(stateCodes.length);

    const districtCodes = LOCATIONS.states.flatMap((state) =>
      state.districts.map((district) => district.code),
    );
    expect(new Set(districtCodes).size).toBe(districtCodes.length);
  });

  it('keeps every city inside plausible India bounds with a parent district', () => {
    expect(ALL_CITIES.length).toBeGreaterThan(120);
    for (const city of ALL_CITIES) {
      expect(Number.isFinite(city.lat)).toBe(true);
      expect(Number.isFinite(city.lng)).toBe(true);
      expect(city.lat).toBeGreaterThan(6);
      expect(city.lat).toBeLessThan(38);
      expect(city.lng).toBeGreaterThan(68);
      expect(city.lng).toBeLessThan(98);
      expect(city.stateCode.length).toBeGreaterThan(0);
      expect(city.districtCode.length).toBeGreaterThan(0);
    }
  });

  it('marks Pune as the only bundled hospital-coverage city in v0.7.0', () => {
    const withHospitalData = ALL_CITIES.filter(
      (city) => city.hasHospitalData,
    ).map((city) => city.id);
    expect(withHospitalData).toEqual(['pune']);
    expect(DEFAULT_CITY_ID).toBe('pune');
  });
});

describe('city lookup and localization', () => {
  it('looks up known cities and returns null for unknown ids', () => {
    const pune = getCityById('pune');
    expect(pune).not.toBeNull();
    expect(pune?.stateCode).toBe('MH');
    expect(pune?.districtCode).toBe('MH-PUN');
    expect(pune?.hasHospitalData).toBe(true);
    expect(getCityById('does-not-exist')).toBeNull();
  });

  it('resolves localized city, state, and locality names with English fallback', () => {
    expect(getLocalizedCityName({ en: 'Pune', hi: 'पुणे', mr: 'पुणे' }, 'hi')).toBe(
      'पुणे',
    );
    expect(getLocalizedCityName({ en: 'Pune', hi: 'पुणे', mr: 'पुणे' }, 'mr')).toBe(
      'पुणे',
    );
    expect(getLocalizedCityName({ en: 'Unmapped' }, 'hi')).toBe('Unmapped');

    expect(
      getLocalizedStateName(
        { en: 'Maharashtra', hi: 'महाराष्ट्र', mr: 'महाराष्ट्र' },
        'mr',
      ),
    ).toBe('महाराष्ट्र');
    expect(getLocalizedStateName({ en: 'Goa' }, 'hi')).toBe('Goa');

    const pune = getCityById('pune');
    expect(pune).not.toBeNull();
    if (!pune) return;
    const hadapsar = pune.localities.find(
      (locality) => locality.id === 'hadapsar',
    );
    expect(hadapsar).toBeDefined();
    if (!hadapsar) return;
    expect(getLocalizedLocalityName(hadapsar, 'hi')).toBe('हडपसर');
    expect(getLocalizedLocalityName(hadapsar, 'en')).toBe('Hadapsar');
  });

  it('builds localized search labels and district/state subtitles', () => {
    const pune = getCityById('pune');
    expect(pune).not.toBeNull();
    if (!pune) return;

    expect(getCitySearchLabel(pune, 'en')).toBe('Pune, Maharashtra');
    expect(getCitySubtitle(pune, 'en')).toBe('Pune · Maharashtra');
    expect(getCitySubtitle(pune, 'mr')).toBe('पुणे · महाराष्ट्र');
  });
});

describe('state / district / city cascade', () => {
  it('sorts state options by active locale', () => {
    for (const language of ['en', 'hi', 'mr'] as const) {
      const states = getStates(language);
      expect(states).toHaveLength(36);
      const locale =
        language === 'en' ? 'en-IN' : language === 'hi' ? 'hi-IN' : 'mr-IN';
      const labels = states.map((state) => state.label);
      expect(labels).toEqual(
        [...labels].sort((a, b) => a.localeCompare(b, locale)),
      );
    }
  });

  it('lists districts for a state and cities for a district', () => {
    const districts = getDistricts('MH', 'en');
    expect(districts.some((district) => district.code === 'MH-PUN')).toBe(true);

    const cities = getCitiesInDistrict('MH', 'MH-PUN', 'en');
    expect(cities.map((city) => city.id)).toEqual(
      expect.arrayContaining(['pune', 'pimpri-chinchwad', 'baramati']),
    );
  });

  it('returns empty lists for unknown parents', () => {
    expect(getDistricts('ZZ', 'en')).toEqual([]);
    expect(getCitiesInDistrict('MH', 'ZZ', 'en')).toEqual([]);
  });
});

describe('instant city search', () => {
  it('ranks exact/prefix city matches first', () => {
    expect(searchCities('pune', 'en')[0]?.id).toBe('pune');
    expect(searchCities('mumbai', 'en')[0]?.id).toBe('mumbai');
    expect(searchCities('bengaluru', 'en')[0]?.id).toBe('bengaluru');
  });

  it('matches Hindi and Marathi labels regardless of active language', () => {
    expect(searchCities('पुणे', 'en')[0]?.id).toBe('pune');
    expect(searchCities('मुंबई', 'en')[0]?.id).toBe('mumbai');
    expect(searchCities('बेंगलुरु', 'hi')[0]?.id).toBe('bengaluru');
    expect(searchCities('नागपूर', 'en')[0]?.id).toBe('nagpur');
  });

  it('matches parent district and state names', () => {
    const results = searchCities('maharashtra', 'en');
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((city) => city.stateCode === 'MH')).toBe(true);

    const districts = searchCities('pune district', 'en');
    expect(districts).toEqual([]);

    const byDistrict = searchCities('pune', 'en', 4);
    expect(byDistrict).toHaveLength(4);
  });

  it('is case-insensitive and trims whitespace', () => {
    expect(searchCities('  PUNE  ', 'en')[0]?.id).toBe('pune');
  });

  it('returns an empty list for blank or non-matching queries', () => {
    expect(searchCities('', 'en')).toEqual([]);
    expect(searchCities('   ', 'en')).toEqual([]);
    expect(searchCities('zzzzzz', 'en')).toEqual([]);
    expect(searchCities('pune', 'en', 0)).toEqual([]);
  });

  it('respects the result limit', () => {
    expect(searchCities('a', 'en', 3)).toHaveLength(3);
  });
});

describe('locality helpers and last-city persistence', () => {
  it('returns Pune locality chips and an empty list for other cities', () => {
    const localities = getCityLocalities('pune');
    expect(localities.map((locality) => locality.id)).toEqual(
      expect.arrayContaining([
        'kharadi',
        'hadapsar',
        'magarpatta',
        'hinjawadi',
      ]),
    );
    expect(getCityLocalities('mumbai')).toEqual([]);
    expect(getCityLocalities('missing')).toEqual([]);
  });

  it('persists only valid city ids and clears cleanly', () => {
    expect(getLastCityId()).toBeNull();
    expect(saveLastCityId('mumbai')).toBe(true);
    expect(getLastCityId()).toBe('mumbai');
    expect(saveLastCityId('not-a-city')).toBe(false);
    expect(getLastCityId()).toBe('mumbai');
    expect(clearLastCityId()).toBe(true);
    expect(getLastCityId()).toBeNull();
  });
});
