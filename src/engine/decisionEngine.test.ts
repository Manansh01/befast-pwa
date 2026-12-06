import { describe, expect, it } from 'vitest';
import { PUNE_HOSPITALS } from '../data/hospitals';
import type {
  BefastDomain,
  BefastResponses,
  StrokeHospital,
  StrokePassport,
} from '../types/stroke';
import {
  buildMapsDirectionsUrl,
  buildPassportShareText,
  buildSmsShareUrl,
  buildWhatsAppShareUrl,
  calculateHaversineKm,
  rankHospitals,
} from './hospitalRanker';
import {
  BEFAST_ANSWERS,
  BEFAST_DOMAINS,
  DEFAULT_BEFAST_RESPONSES,
  evaluateBefast,
} from './triageEngine';

function generateAll1024Combinations(): BefastResponses[] {
  const combinations: BefastResponses[] = [];
  for (const balance of BEFAST_ANSWERS) {
    for (const eyes of BEFAST_ANSWERS) {
      for (const face of BEFAST_ANSWERS) {
        for (const arm of BEFAST_ANSWERS) {
          for (const speech of BEFAST_ANSWERS) {
            combinations.push({ balance, eyes, face, arm, speech });
          }
        }
      }
    }
  }
  return combinations;
}

describe('BE-FAST Decision Engine — 1,024-Combination Safety Suite (I1–I4)', () => {
  const allCombinations = generateAll1024Combinations();

  it('generates exactly 1,024 unique serialized BE-FAST states (4^5)', () => {
    expect(allCombinations).toHaveLength(1024);
    const serialized = new Set(
      allCombinations.map((state) =>
        BEFAST_DOMAINS.map((domain) => `${domain}=${state[domain]}`).join('&'),
      ),
    );
    expect(serialized.size).toBe(1024);
  });

  it('initializes DEFAULT_BEFAST_RESPONSES to unanswered across all 5 domains', () => {
    expect(DEFAULT_BEFAST_RESPONSES).toEqual({
      balance: 'unanswered',
      eyes: 'unanswered',
      face: 'unanswered',
      arm: 'unanswered',
      speech: 'unanswered',
    });
  });

  it('enforces Invariants I1–I4 and exact partition counts (781 / 211 / 992 / 32) across all 1,024 states', () => {
    let positiveEscalations = 0;
    let unsureEscalations = 0;
    let lowSuspicionStates = 0;

    for (const state of allCombinations) {
      const snapshot = { ...state };
      const firstRun = evaluateBefast(state);
      const secondRun = evaluateBefast(state);

      // I4: Deterministic pure function with zero side effects or mutation
      expect(secondRun).toEqual(firstRun);
      expect(state).toEqual(snapshot);

      // I3: Ambulance 108 access is ALWAYS true and unobstructed
      expect(firstRun.showAmbulance108).toBe(true);
      expect(firstRun.ambulanceTelUri).toBe('tel:108');

      const expectedPositive: BefastDomain[] = BEFAST_DOMAINS.filter(
        (d) => state[d] === 'yes',
      );
      const expectedUnsure: BefastDomain[] = BEFAST_DOMAINS.filter(
        (d) => state[d] === 'unsure',
      );

      expect(firstRun.positiveSigns).toEqual(expectedPositive);
      expect(firstRun.unsureSigns).toEqual(expectedUnsure);

      if (expectedPositive.length > 0) {
        // I1: Any 'yes' routes immediately to emergency escalation
        positiveEscalations += 1;
        expect(firstRun.escalateImmediately).toBe(true);
        expect(firstRun.severity).toBe('EMERGENCY_ESCALATE');
        expect(firstRun.reasonCode).toBe('POSITIVE_SIGN_DETECTED');
      } else if (expectedUnsure.length > 0) {
        // I2: Zero 'yes' and >=1 'unsure' routes conservatively to emergency escalation
        unsureEscalations += 1;
        expect(firstRun.escalateImmediately).toBe(true);
        expect(firstRun.severity).toBe('EMERGENCY_ESCALATE');
        expect(firstRun.reasonCode).toBe('UNSURE_SIGN_CONSERVATIVE_ESCALATION');
      } else {
        lowSuspicionStates += 1;
        expect(firstRun.escalateImmediately).toBe(false);
        expect(firstRun.severity).toBe('LOW_SUSPICION_MONITOR');
        expect(firstRun.reasonCode).toBe('NO_SIGNS_REPORTED');
      }
    }

    expect(positiveEscalations).toBe(781);
    expect(unsureEscalations).toBe(211);
    expect(positiveEscalations + unsureEscalations).toBe(992);
    expect(lowSuspicionStates).toBe(32);
    expect(positiveEscalations + unsureEscalations + lowSuspicionStates).toBe(
      1024,
    );
  });

  it('aggregates all 5 completed BE-FAST responses into positiveSigns and unsureSigns', () => {
    const outcome = evaluateBefast({
      balance: 'yes',
      eyes: 'unsure',
      face: 'yes',
      arm: 'no',
      speech: 'unsure',
    });
    expect(outcome.severity).toBe('EMERGENCY_ESCALATE');
    expect(outcome.escalateImmediately).toBe(true);
    expect(outcome.reasonCode).toBe('POSITIVE_SIGN_DETECTED');
    expect(outcome.positiveSigns).toEqual(['balance', 'face']);
    expect(outcome.unsureSigns).toEqual(['eyes', 'speech']);
  });
});

describe('Offline Hospital Ranker & URI Formatters', () => {
  it('computes Haversine distance in km rounded to 1 decimal place', () => {
    expect(calculateHaversineKm(18.5334, 73.8772, 18.5334, 73.8772)).toBe(0);
    const dist = calculateHaversineKm(18.5334, 73.8772, 18.5985, 73.7371);
    expect(dist).toBeGreaterThan(15);
    expect(dist).toBeLessThan(18);
    expect(Number(dist.toFixed(1))).toBe(dist);
  });

  it('ranks PUNE_HOSPITALS by Haversine distance in gps mode and breaks ties with comprehensive first', () => {
    const nearHinjawadi = rankHospitals(PUNE_HOSPITALS, {
      mode: 'gps',
      lat: 18.598,
      lng: 73.737,
    });
    expect(nearHinjawadi).toHaveLength(10);
    expect(nearHinjawadi[0]?.id).toBe('ruby-hall-hinjawadi');
    expect(nearHinjawadi[0]?.distanceKm).toBeLessThan(1);
    expect(nearHinjawadi[0]?.isSelectedAreaMatch).toBe(false);

    const synthetic: StrokeHospital[] = [
      {
        id: 'primary-tie',
        name: 'Primary',
        area: 'Area',
        lat: 18.52,
        lng: 73.85,
        emergencyPhone: '+91111',
        strokeTier: 'primary',
        capabilities: 'CT',
        verified: false,
      },
      {
        id: 'comp-tie',
        name: 'Comprehensive',
        area: 'Area',
        lat: 18.52,
        lng: 73.85,
        emergencyPhone: '+91222',
        strokeTier: 'comprehensive',
        capabilities: 'CT/MRI',
        verified: true,
      },
    ];
    const tied = rankHospitals(synthetic, {
      mode: 'gps',
      lat: 18.52,
      lng: 73.85,
    });
    expect(tied.map((h) => h.id)).toEqual(['comp-tie', 'primary-tie']);
  });

  it('prioritizes matching area (comprehensive before primary) with null distance in area fallback mode', () => {
    const ranked = rankHospitals(PUNE_HOSPITALS, {
      mode: 'area',
      area: 'Bund Garden / Sassoon Road',
    });
    expect(ranked.every((h) => h.distanceKm === null)).toBe(true);
    expect(ranked[0]?.area).toBe('Bund Garden / Sassoon Road');
    expect(ranked[1]?.area).toBe('Bund Garden / Sassoon Road');
    expect(ranked[0]?.isSelectedAreaMatch).toBe(true);
    expect(ranked[1]?.isSelectedAreaMatch).toBe(true);
    expect(ranked[2]?.isSelectedAreaMatch).toBe(false);

    const nonMatches = ranked.slice(2);
    const firstPrimaryIdx = nonMatches.findIndex(
      (h) => h.strokeTier === 'primary',
    );
    const lastComprehensiveIdx = nonMatches
      .map((h) => h.strokeTier)
      .lastIndexOf('comprehensive');
    expect(lastComprehensiveIdx).toBeLessThan(firstPrimaryIdx);
  });

  it('sorts comprehensive before primary with null distance in none mode', () => {
    const ranked = rankHospitals(PUNE_HOSPITALS, { mode: 'none' });
    expect(ranked.every((h) => h.distanceKm === null)).toBe(true);
    expect(ranked.every((h) => h.isSelectedAreaMatch === false)).toBe(true);
    const firstPrimaryIdx = ranked.findIndex((h) => h.strokeTier === 'primary');
    const lastComprehensiveIdx = ranked
      .map((h) => h.strokeTier)
      .lastIndexOf('comprehensive');
    expect(lastComprehensiveIdx).toBeLessThan(firstPrimaryIdx);
  });

  it('builds universal Google Maps, WhatsApp, SMS, and tel URIs with zero API keys', () => {
    expect(buildMapsDirectionsUrl(18.5334, 73.8772)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=18.5334,73.8772',
    );

    const passport: StrokePassport = {
      positiveSigns: ['face', 'speech'],
      unsureSigns: ['arm'],
      lastKnownWell: 'Within 30 mins',
      onBloodThinners: 'yes',
      patientAge: '68',
      emergencyContactPhone: '+919822000000',
      createdAtIso: '2026-12-06T05:05:00.000Z',
    };
    const nearest = rankHospitals(PUNE_HOSPITALS, {
      mode: 'gps',
      lat: 18.5334,
      lng: 73.8772,
    })[0];

    expect(nearest?.telUri).toBe('tel:+917057700700');
    const shareText = buildPassportShareText(passport, nearest);
    expect(shareText).toContain('Ruby Hall Clinic, Sassoon Road');
    expect(buildWhatsAppShareUrl(shareText)).toBe(
      `https://wa.me/?text=${encodeURIComponent(shareText)}`,
    );
    expect(buildSmsShareUrl(shareText, '+919822000000')).toBe(
      `sms:+919822000000?body=${encodeURIComponent(shareText)}`,
    );
    expect(buildSmsShareUrl(shareText)).toBe(
      `sms:?body=${encodeURIComponent(shareText)}`,
    );
  });
});
