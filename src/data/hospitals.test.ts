// @ts-expect-error Node built-in available in Vitest node environment
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { rankHospitals } from '../engine/hospitalRanker';
import {
  getLocalizedAreaName,
  getLocalizedAreaOptions,
  getLocalizedHospitalName,
  PUNE_AREAS,
  PUNE_HOSPITALS,
} from './hospitals';

const EXPECTED_HEAD_BASELINE = [
  {
    id: 'manipal-kharadi',
    lat: 18.54092,
    lng: 73.93568,
    emergencyPhone: '+912061656666',
    strokeTier: 'comprehensive',
    verified: false,
  },
  {
    id: 'sahyadri-nagar-road',
    lat: 18.5532,
    lng: 73.8931,
    emergencyPhone: '+912067213000',
    strokeTier: 'comprehensive',
    verified: false,
  },
  {
    id: 'ruby-hall-sassoon',
    lat: 18.5334,
    lng: 73.8772,
    emergencyPhone: '+917057700700',
    strokeTier: 'comprehensive',
    verified: true,
  },
  {
    id: 'jehangir-sassoon',
    lat: 18.53028,
    lng: 73.87667,
    emergencyPhone: '+912066819999',
    strokeTier: 'comprehensive',
    verified: false,
  },
  {
    id: 'noble-hadapsar',
    lat: 18.517702,
    lng: 73.927418,
    emergencyPhone: '+912066285000',
    strokeTier: 'primary',
    verified: false,
  },
  {
    id: 'sahyadri-hadapsar',
    lat: 18.4991,
    lng: 73.9551,
    emergencyPhone: '+912067215000',
    strokeTier: 'primary',
    verified: false,
  },
  {
    id: 'ruby-hall-wanowrie',
    lat: 18.4851,
    lng: 73.8967,
    emergencyPhone: '+912066494949',
    strokeTier: 'primary',
    verified: true,
  },
  {
    id: 'deccan-hardikar-shivajinagar',
    lat: 18.53022,
    lng: 73.84754,
    emergencyPhone: '+912041095000',
    strokeTier: 'primary',
    verified: false,
  },
  {
    id: 'sahyadri-deccan',
    lat: 18.5173,
    lng: 73.8396,
    emergencyPhone: '+912067215000',
    strokeTier: 'comprehensive',
    verified: false,
  },
  {
    id: 'ruby-hall-hinjawadi',
    lat: 18.5985,
    lng: 73.7371,
    emergencyPhone: '+912066999930',
    strokeTier: 'comprehensive',
    verified: true,
  },
] as const;

describe('hospitals.json integrity, multi-area keys & display localization', () => {
  it('preserves all git HEAD ids, coordinates, phones, strokeTier, and verified flags identically', () => {
    expect(PUNE_HOSPITALS).toHaveLength(10);
    const actualBaseline = PUNE_HOSPITALS.map((h) => ({
      id: h.id,
      lat: h.lat,
      lng: h.lng,
      emergencyPhone: h.emergencyPhone,
      strokeTier: h.strokeTier,
      verified: h.verified,
    }));
    expect(actualBaseline).toEqual(EXPECTED_HEAD_BASELINE);
  });

  it('derives unique area keys with zero duplicates and sorts localized labels for en, hi, and mr', () => {
    expect(new Set(PUNE_AREAS).size).toBe(PUNE_AREAS.length);
    expect(PUNE_AREAS).toContain('hadapsar');
    expect(PUNE_AREAS).toContain('magarpatta');

    for (const lang of ['en', 'hi', 'mr'] as const) {
      const options = getLocalizedAreaOptions(lang);
      const locale = lang === 'en' ? 'en-IN' : lang === 'hi' ? 'hi-IN' : 'mr-IN';
      const labels = options.map((opt) => opt.label);
      const sortedLabels = [...labels].sort((a, b) =>
        a.localeCompare(b, locale),
      );
      expect(labels).toEqual(sortedLabels);
      expect(new Set(options.map((opt) => opt.key)).size).toBe(options.length);
    }
  });

  it('ranks both Hadapsar hospitals first when "hadapsar" is selected, and Noble first for "magarpatta"', () => {
    const hadapsarRanked = rankHospitals(PUNE_HOSPITALS, {
      mode: 'area',
      area: 'hadapsar',
    });
    const hadapsarTopIds = hadapsarRanked.slice(0, 2).map((h) => h.id);
    expect(hadapsarTopIds).toContain('noble-hadapsar');
    expect(hadapsarTopIds).toContain('sahyadri-hadapsar');
    expect(hadapsarRanked[0]?.isSelectedAreaMatch).toBe(true);
    expect(hadapsarRanked[1]?.isSelectedAreaMatch).toBe(true);
    expect(hadapsarRanked[2]?.isSelectedAreaMatch).toBe(false);

    const magarpattaRanked = rankHospitals(PUNE_HOSPITALS, {
      mode: 'area',
      area: 'magarpatta',
    });
    expect(magarpattaRanked[0]?.id).toBe('noble-hadapsar');
    expect(magarpattaRanked[0]?.isSelectedAreaMatch).toBe(true);
    expect(magarpattaRanked[1]?.isSelectedAreaMatch).toBe(false);
  });

  it('localizes hospital and area display names with English fallback when missing', () => {
    const ruby = PUNE_HOSPITALS.find((h) => h.id === 'ruby-hall-sassoon');
    expect(ruby).toBeDefined();
    if (!ruby) return;

    expect(getLocalizedHospitalName(ruby, 'en')).toBe(
      'Ruby Hall Clinic, Sassoon Road',
    );
    expect(getLocalizedHospitalName(ruby, 'hi')).toBe(
      'रूबी हॉल क्लिनिक, ससून रोड',
    );
    expect(getLocalizedHospitalName(ruby, 'mr')).toBe(
      'रुबी हॉल क्लिनिक, ससून रोड',
    );

    const missingTranslations = { name: 'Fallback Hospital' };
    expect(getLocalizedHospitalName(missingTranslations, 'hi')).toBe(
      'Fallback Hospital',
    );
    expect(getLocalizedHospitalName(missingTranslations, 'mr')).toBe(
      'Fallback Hospital',
    );

    expect(getLocalizedAreaName('hadapsar', 'hi')).toBe('हडपसर');
    expect(getLocalizedAreaName('Kharadi / Wagholi Corridor', 'hi')).toBe(
      'खराडी / वाघोली कॉरिडोर',
    );
    expect(getLocalizedAreaName('Unknown Area', 'mr')).toBe('Unknown Area');
  });

  it('keeps canonical English Maps and tel URIs intact in rankHospitals', () => {
    const ranked = rankHospitals(PUNE_HOSPITALS, {
      mode: 'gps',
      lat: 18.5334,
      lng: 73.8772,
    });
    expect(ranked[0]?.mapsDirectionsUrl).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=18.5334,73.8772',
    );
    expect(ranked[0]?.telUri).toBe('tel:+917057700700');
  });

  it('emits a non-fatal duplicate-phone warning for sahyadri-hadapsar and sahyadri-deccan in validate-hospitals.mjs', () => {
    const result = spawnSync('node', ['scripts/validate-hospitals.mjs'], {
      encoding: 'utf8',
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Hospital dataset validation PASSED');
    expect(result.stderr).toContain('WARNING: Duplicate emergencyPhone');
    expect(result.stderr).toContain('+912067215000');
    expect(result.stderr).toContain('sahyadri-hadapsar');
    expect(result.stderr).toContain('sahyadri-deccan');
  });
});
