import { describe, expect, it } from 'vitest';
import { PUNE_HOSPITALS } from '../../data/hospitals';
import { evaluatePCDM } from '../../lib/pcdm';
import type { ClinicalTriageVector } from '../../types/emergency';
import type { EmergencyHospital } from '../../types/hospital';
import { evaluateGHCWR, inferHospitalCapabilities } from '../gh-cwr';

// Origin: ~18.5204, 73.8567 (1 deg lat ≈ 111.19 km)
const ORIGIN = { lat: 18.5204, lng: 73.8567 };

function latAtKm(kmNorth: number): number {
  return ORIGIN.lat + kmNorth / 111.195;
}

function makeHospital(
  overrides: Partial<EmergencyHospital> & { id: string; name: string },
): EmergencyHospital {
  return {
    area: 'Central',
    lat: latAtKm(2),
    lng: ORIGIN.lng,
    emergencyPhone: '+912012345678',
    strokeTier: 'primary',
    capabilities: 'Emergency',
    verified: true,
    ...overrides,
  };
}

function makeStemiVector(): ClinicalTriageVector {
  return evaluatePCDM({
    category: 'cardiac',
    ageGroup: 'adult_child',
    isAloneCaller: false,
    lkwElapsedMin: 45,
    onBloodThinners: 'no',
    cardiac: {
      unresponsiveNotBreathing: 'no',
      chestPainPressure: 'yes',
      coldSweatNauseaFaint: 'yes',
      acuteBreathlessnessAtRest: 'no',
      shockPaleClammy: 'no',
    },
  });
}

function makeArrestVector(): ClinicalTriageVector {
  return evaluatePCDM({
    category: 'cardiac',
    ageGroup: 'adult_child',
    isAloneCaller: false,
    lkwElapsedMin: 3,
    onBloodThinners: 'no',
    cardiac: {
      unresponsiveNotBreathing: 'yes',
      chestPainPressure: 'no',
      coldSweatNauseaFaint: 'no',
      acuteBreathlessnessAtRest: 'no',
      shockPaleClammy: 'no',
    },
  });
}

function makeLvoVector(lkwElapsedMin: number): ClinicalTriageVector {
  return evaluatePCDM({
    category: 'neuro',
    ageGroup: 'adult_child',
    isAloneCaller: false,
    lkwElapsedMin,
    onBloodThinners: 'no',
    neuro: {
      balance: 'no',
      eyes: 'no',
      face: 'yes',
      arm: 'yes',
      speech: 'yes',
    },
  });
}

describe('Algorithm #2 — GH-CWR (Golden-Hour Capability-Window Router)', () => {
  it('avoids STEMI transfer trap: 14 km 24x7 Cath Lab outranks 1.5 km primary PHC', () => {
    const phc = makeHospital({
      id: 'phc-near',
      name: 'Nearby PHC',
      lat: latAtKm(1.5),
      facilityTier: 'chc_phc_basic',
      capabilityTags: ['stabilization_basic'],
      strokeTier: 'primary',
      verificationState: 'er_verified',
    });
    const cathLab = makeHospital({
      id: 'cath-14km',
      name: 'Cardiac Cath Institute',
      lat: latAtKm(14),
      facilityTier: 'tertiary_comprehensive',
      capabilityTags: ['cath_lab_24x7'],
      strokeTier: 'comprehensive',
      verificationState: 'er_verified',
    });

    const ranked = evaluateGHCWR(
      [phc, cathLab],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeStemiVector(),
    );

    expect(ranked[0]?.id).toBe('cath-14km');
    expect(ranked[0]?.isTransferTrapRisk).toBe(false);
    expect(ranked[0]?.rationaleTags).toContain('CATH_LAB_PRIORITY');

    const rankedPhc = ranked.find((h) => h.id === 'phc-near');
    expect(rankedPhc?.isTransferTrapRisk).toBe(true);
    expect(rankedPhc?.routeWarning).toContain('24x7 Cath Lab');
  });

  it('prioritizes closest 1.5 km stabilization center over 8 km Cath Lab during cardiac arrest resuscitation', () => {
    const clinic = makeHospital({
      id: 'stabilize-near',
      name: 'Closest Casualty Stabilization',
      lat: latAtKm(1.5),
      facilityTier: 'chc_phc_basic',
      capabilityTags: ['stabilization_basic'],
      verificationState: 'er_verified',
    });
    const cathLab = makeHospital({
      id: 'cath-8km',
      name: 'Tertiary Cath Lab',
      lat: latAtKm(8),
      facilityTier: 'tertiary_comprehensive',
      capabilityTags: ['cath_lab_24x7', 'stabilization_basic'],
      verificationState: 'er_verified',
    });

    const ranked = evaluateGHCWR(
      [cathLab, clinic],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeArrestVector(),
    );

    expect(ranked[0]?.id).toBe('stabilize-near');
    expect(ranked[0]?.isTransferTrapRisk).toBe(false);
    expect(ranked[0]?.rationaleTags).toContain('NEAREST_STABILIZATION');
  });

  it('splits LVO stroke routing across windows: 3 km IVT <=4.5h vs 25 km Thrombectomy >4.5h', () => {
    const primaryStroke = makeHospital({
      id: 'stroke-primary-3km',
      name: 'District Stroke Unit',
      lat: latAtKm(3),
      facilityTier: 'district_secondary',
      capabilityTags: ['stroke_center'],
      strokeTier: 'primary',
      verificationState: 'er_verified',
    });
    const evtCenter = makeHospital({
      id: 'evt-comp-25km',
      name: 'Comprehensive Thrombectomy Center',
      lat: latAtKm(25),
      facilityTier: 'tertiary_comprehensive',
      capabilityTags: ['stroke_center', 'thrombectomy_24x7'],
      strokeTier: 'comprehensive',
      verificationState: 'er_verified',
    });

    const earlyIvt = evaluateGHCWR(
      [evtCenter, primaryStroke],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeLvoVector(90),
    );
    expect(earlyIvt[0]?.id).toBe('stroke-primary-3km');

    const laterEvt = evaluateGHCWR(
      [primaryStroke, evtCenter],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeLvoVector(360),
    );
    expect(laterEvt[0]?.id).toBe('evt-comp-25km');
    expect(laterEvt[0]?.rationaleTags).toContain('THROMBECTOMY_WINDOW_MATCH');
  });

  it('applies rural 2x rescue-safety expansion to pull an 80 km tertiary ER above a 5 km PHC without ever returning []', () => {
    const ruralPhc = makeHospital({
      id: 'rural-phc-5km',
      name: 'Block PHC',
      lat: latAtKm(5),
      facilityTier: 'chc_phc_basic',
      capabilityTags: ['stabilization_basic'],
      verificationState: 'er_verified',
    });
    const distantTertiary = makeHospital({
      id: 'tertiary-80km',
      name: 'Medical College Cath Center',
      lat: latAtKm(80),
      facilityTier: 'tertiary_comprehensive',
      capabilityTags: ['cath_lab_24x7'],
      strokeTier: 'comprehensive',
      verificationState: 'er_verified',
    });

    const withTertiary = evaluateGHCWR(
      [ruralPhc, distantTertiary],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeStemiVector(),
      { maxRadiusKm: 50 },
    );

    expect(withTertiary).toHaveLength(2);
    expect(withTertiary[0]?.id).toBe('tertiary-80km');
    expect(withTertiary[1]?.isTransferTrapRisk).toBe(true);

    // Even when ONLY PHC exists everywhere, never returns []
    const onlyPhc = evaluateGHCWR(
      [ruralPhc],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeStemiVector(),
      { maxRadiusKm: 50 },
    );
    expect(onlyPhc).toHaveLength(1);
    expect(onlyPhc[0]?.isTransferTrapRisk).toBe(true);
  });

  it('excludes flagged_stale facilities when active hospitals exist, but retains with warning if all are stale', () => {
    const stale = makeHospital({
      id: 'stale-cath',
      name: 'Reported Closed Cath Hospital',
      lat: latAtKm(2),
      capabilityTags: ['cath_lab_24x7'],
      verificationState: 'flagged_stale',
    });
    const active = makeHospital({
      id: 'active-cath',
      name: 'Verified Cath Hospital',
      lat: latAtKm(6),
      capabilityTags: ['cath_lab_24x7'],
      verificationState: 'er_verified',
    });

    const mixed = evaluateGHCWR(
      [stale, active],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeStemiVector(),
    );
    expect(mixed.map((h) => h.id)).toEqual(['active-cath']);

    const allStale = evaluateGHCWR(
      [stale],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeStemiVector(),
    );
    expect(allStale).toHaveLength(1);
    expect(allStale[0]?.routeWarning).toContain('flagged stale');
  });

  it('applies PM-JAY / Govt equity bonus on near-ties without overriding missing life-saving specialties', () => {
    const privateCath = makeHospital({
      id: 'private-cath-10km',
      name: 'Private Heart Center',
      lat: latAtKm(10),
      facilityTier: 'tertiary_comprehensive',
      capabilityTags: ['cath_lab_24x7'],
      govtFacility: false,
      pmjayEmpaneled: false,
      verificationState: 'er_verified',
    });
    const govtPmjayCath = makeHospital({
      id: 'govt-pmjay-cath-12km',
      name: 'Govt PM-JAY Cath Hospital',
      lat: latAtKm(12.5),
      facilityTier: 'tertiary_comprehensive',
      capabilityTags: ['cath_lab_24x7'],
      govtFacility: true,
      pmjayEmpaneled: true,
      verificationState: 'er_verified',
    });
    const govtPhc = makeHospital({
      id: 'govt-phc-1km',
      name: 'Govt Basic PHC',
      lat: latAtKm(1),
      facilityTier: 'chc_phc_basic',
      capabilityTags: ['stabilization_basic'],
      govtFacility: true,
      pmjayEmpaneled: true,
      verificationState: 'er_verified',
    });

    const ranked = evaluateGHCWR(
      [privateCath, govtPmjayCath, govtPhc],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeStemiVector(),
      { preferPublicOrPmjay: true },
    );

    expect(ranked[0]?.id).toBe('govt-pmjay-cath-12km');
    expect(ranked[0]?.rationaleTags).toContain('PMJAY_AVAILABLE');
    expect(ranked[0]?.rationaleTags).toContain('GOVT_FREE_ER');
    expect(ranked[1]?.id).toBe('private-cath-10km');
    expect(ranked[2]?.id).toBe('govt-phc-1km');
  });

  it('preserves stableOrder against live GPS jitter while updating distanceKm and compositeScore', () => {
    const h1 = makeHospital({
      id: 'h1',
      name: 'Hospital One',
      lat: latAtKm(2),
      capabilityTags: ['cath_lab_24x7'],
      verificationState: 'er_verified',
    });
    const h2 = makeHospital({
      id: 'h2',
      name: 'Hospital Two',
      lat: latAtKm(6),
      capabilityTags: ['cath_lab_24x7'],
      verificationState: 'er_verified',
    });

    const initial = evaluateGHCWR(
      [h1, h2],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeStemiVector(),
    );
    expect(initial.map((h) => h.id)).toEqual(['h1', 'h2']);

    // Shift GPS directly next to h2; stableOrder must keep ['h1', 'h2'] order
    const refined = evaluateGHCWR(
      [h1, h2],
      { mode: 'gps', lat: latAtKm(6), lng: ORIGIN.lng },
      makeStemiVector(),
      { stableOrder: ['h1', 'h2'] },
    );
    expect(refined.map((h) => h.id)).toEqual(['h1', 'h2']);
    expect(refined[0]?.distanceKm).toBeGreaterThan(3);
    expect(refined[1]?.distanceKm).toBe(0);
    expect(refined[1]?.compositeScore).not.toBe(initial[1]?.compositeScore);
  });

  it('maintains legacy compatibility: Pune PUNE_HOSPITALS capability inference, telUri, city coords & Maps URL', () => {
    const sample = PUNE_HOSPITALS[0];
    expect(sample).toBeDefined();
    if (!sample) return;

    const inferred = inferHospitalCapabilities(sample);
    expect(inferred.has('stroke_center')).toBe(true);
    expect(inferred.has('stabilization_basic')).toBe(true);

    const cityRanked = evaluateGHCWR(
      PUNE_HOSPITALS,
      { mode: 'city', cityId: 'pune', lat: ORIGIN.lat, lng: ORIGIN.lng },
      makeLvoVector(90),
    );
    expect(cityRanked.length).toBe(PUNE_HOSPITALS.length);
    expect(cityRanked[0]?.distanceKm).not.toBeNull();
    expect(cityRanked[0]?.telUri).toMatch(/^tel:\+?\d+/);
    expect(cityRanked[0]?.mapsDirectionsUrl).toContain(
      'https://www.google.com/maps/dir/?api=1&destination=',
    );
    expect(cityRanked[0]?.mapsDirectionsUrl).not.toContain('[');
  });

  it('penalizes stabilization_only PHCs below capable specialty centers for HYPERACUTE_SPECIALTY without bypass', () => {
    const nearbyPhc = makeHospital({
      id: 'phc-1km',
      name: 'Close PHC',
      lat: latAtKm(1),
      facilityTier: 'chc_phc_basic',
      capabilityTags: ['stabilization_basic'],
      verificationState: 'er_verified',
    });
    const strokeHub = makeHospital({
      id: 'hub-5km',
      name: 'Stroke & Cath Hub',
      lat: latAtKm(5),
      strokeTier: 'comprehensive',
      facilityTier: 'tertiary_comprehensive',
      capabilityTags: ['stroke_center', 'thrombectomy_24x7', 'cath_lab_24x7'],
      verificationState: 'er_verified',
    });

    const neuroNoBypass: ClinicalTriageVector = {
      ...makeStemiVector(),
      category: 'neuro',
      acuityTier: 'HYPERACUTE_SPECIALTY',
      bypassPrimaryClinic: false,
      requiredCapabilities: ['stroke_center', 'thrombectomy_24x7'],
    };

    const ranked = evaluateGHCWR(
      [nearbyPhc, strokeHub],
      { mode: 'gps', lat: ORIGIN.lat, lng: ORIGIN.lng },
      neuroNoBypass,
    );
    expect(ranked[0]?.id).toBe('hub-5km');
    expect(ranked[1]?.id).toBe('phc-1km');
    expect(ranked[1]?.capabilityMatch).toBe('stabilization_only');
  });
});
