import { describe, expect, it } from 'vitest';
import { MAX_HOSPITAL_SEARCH_RADIUS_KM } from '../constants/app';
import { PUNE_HOSPITALS } from '../data/hospitals';
import { rankHospitals } from './hospitalRanker';

describe('city / GPS coverage guard', () => {
  it('ranks Pune hospitals by distance from the selected city centre', () => {
    const ranked = rankHospitals(PUNE_HOSPITALS, {
      mode: 'city',
      cityId: 'pune',
      lat: 18.5204,
      lng: 73.8567,
      label: 'Pune',
    });

    expect(ranked).toHaveLength(10);
    const distances = ranked.map((hospital) => hospital.distanceKm);
    expect(distances).toEqual(
      [...distances].sort(
        (a, b) =>
          (a ?? Number.POSITIVE_INFINITY) - (b ?? Number.POSITIVE_INFINITY),
      ),
    );
    expect(ranked[0]?.distanceKm).toBeLessThan(5);
  });

  it('returns no hospitals when the selected city is far outside coverage', () => {
    const mumbai = rankHospitals(PUNE_HOSPITALS, {
      mode: 'city',
      cityId: 'mumbai',
      lat: 19.076,
      lng: 72.8777,
      label: 'Mumbai',
    });
    expect(mumbai).toEqual([]);

    const delhiGps = rankHospitals(PUNE_HOSPITALS, {
      mode: 'gps',
      lat: 28.6139,
      lng: 77.209,
    });
    expect(delhiGps).toEqual([]);
  });

  it('keeps nearby-city results inside the default radius', () => {
    const lonavala = rankHospitals(PUNE_HOSPITALS, {
      mode: 'city',
      cityId: 'lonavala',
      lat: 18.7546,
      lng: 73.4062,
    });
    expect(lonavala.length).toBeGreaterThan(0);
    expect(
      lonavala.every(
        (hospital) =>
          (hospital.distanceKm ?? Number.POSITIVE_INFINITY) <=
          MAX_HOSPITAL_SEARCH_RADIUS_KM,
      ),
    ).toBe(true);
  });

  it('honours a custom maxRadiusKm override', () => {
    const tight = rankHospitals(
      PUNE_HOSPITALS,
      { mode: 'city', cityId: 'pune', lat: 18.5204, lng: 73.8567 },
      { maxRadiusKm: 2 },
    );
    expect(tight.length).toBeGreaterThan(0);
    expect(tight.length).toBeLessThan(10);
    expect(
      tight.every(
        (hospital) => (hospital.distanceKm ?? Number.POSITIVE_INFINITY) <= 2,
      ),
    ).toBe(true);
  });
});

describe('stable order while refining location', () => {
  it('freezes card order but updates distance labels', () => {
    const first = rankHospitals(PUNE_HOSPITALS, {
      mode: 'gps',
      lat: 18.6,
      lng: 73.8,
    });
    const frozenOrder = first.map((hospital) => hospital.id);
    expect(frozenOrder).toHaveLength(10);

    const refined = rankHospitals(
      PUNE_HOSPITALS,
      { mode: 'gps', lat: 18.45, lng: 73.95 },
      { stableOrder: frozenOrder },
    );

    expect(refined.map((hospital) => hospital.id)).toEqual(frozenOrder);
    expect(refined[0]?.distanceKm).not.toBe(first[0]?.distanceKm);
  });

  it('ignores unknown ids and appends remaining hospitals in default order', () => {
    const ranked = rankHospitals(
      PUNE_HOSPITALS,
      { mode: 'gps', lat: 18.5334, lng: 73.8772 },
      { stableOrder: ['ghost-hospital', 'ruby-hall-sassoon'] },
    );

    expect(ranked).toHaveLength(10);
    expect(ranked[0]?.id).toBe('ruby-hall-sassoon');
  });

  it('leaves default ordering untouched for an empty stable order', () => {
    const plain = rankHospitals(PUNE_HOSPITALS, {
      mode: 'gps',
      lat: 18.5334,
      lng: 73.8772,
    });
    const empty = rankHospitals(
      PUNE_HOSPITALS,
      { mode: 'gps', lat: 18.5334, lng: 73.8772 },
      { stableOrder: [] },
    );
    expect(empty.map((hospital) => hospital.id)).toEqual(
      plain.map((hospital) => hospital.id),
    );
  });
});

describe('existing ranking modes remain unchanged', () => {
  it('keeps area matches first with null distances', () => {
    const ranked = rankHospitals(PUNE_HOSPITALS, {
      mode: 'area',
      area: 'hadapsar',
    });
    expect(ranked.every((hospital) => hospital.distanceKm === null)).toBe(true);
    expect(ranked[0]?.isSelectedAreaMatch).toBe(true);
    expect(ranked[1]?.isSelectedAreaMatch).toBe(true);
    expect(ranked[2]?.isSelectedAreaMatch).toBe(false);
  });

  it('keeps comprehensive-first ordering in none mode', () => {
    const ranked = rankHospitals(PUNE_HOSPITALS, { mode: 'none' });
    expect(ranked).toHaveLength(10);
    const firstPrimaryIndex = ranked.findIndex(
      (hospital) => hospital.strokeTier === 'primary',
    );
    const lastComprehensiveIndex = ranked
      .map((hospital) => hospital.strokeTier)
      .lastIndexOf('comprehensive');
    expect(lastComprehensiveIndex).toBeLessThan(firstPrimaryIndex);
  });

  it('sanitizes invalid emergency phone URIs to tel:108 fallback', () => {
    const ranked = rankHospitals(
      [
        {
          ...PUNE_HOSPITALS[0]!,
          emergencyPhone: 'javascript:alert(1)',
        },
      ],
      { mode: 'none' },
    );
    expect(ranked[0]?.telUri).toBe('tel:108');
  });
});
