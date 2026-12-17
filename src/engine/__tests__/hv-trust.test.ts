import { describe, expect, it } from 'vitest';
import type { HospitalTrustReport } from '../../types/hospital';
import type { CallerSessionState } from '../../types/prealert';
import { evaluateHospitalTrust, evaluatePreAlertSecurity } from '../hv-trust';

const NOW_ISO = '2026-12-17T08:00:00.000Z';
const RECENT_ISO = '2026-12-15T08:00:00.000Z';
const PUNE_LAT = 18.5204;
const PUNE_LNG = 73.8567;
// ~111.195 km per deg lat, ~105.4 km per deg lng around 18.5N
function offsetCoords(
  kmNorth: number,
  kmEast = 0,
): { lat: number; lng: number } {
  return {
    lat: PUNE_LAT + kmNorth / 111.195,
    lng: PUNE_LNG + kmEast / 105.4,
  };
}

describe('Algorithm #4 — HV-Trust (Hospital Verification Trust & Anti-Swatting Engine)', () => {
  it('enforces strict split authority: rejects community capability edits while allowing er_admin / official_registry', () => {
    const communityAttempt: HospitalTrustReport = {
      reportId: 'rep-comm-cap',
      actorHash: 'hash-user-1',
      actorRole: 'otp_community',
      actorTrustTier: 'otp_verified',
      actionType: 'edit_capabilities',
      createdAtIso: RECENT_ISO,
      proposedCapabilities: ['cath_lab_24x7', 'thrombectomy_24x7'],
    };

    const rejected = evaluateHospitalTrust({
      hospital: {
        verificationState: 'unverified',
        lat: PUNE_LAT,
        lng: PUNE_LNG,
        lastVerifiedAtIso: RECENT_ISO,
      },
      reports: [communityAttempt],
      nowIso: NOW_ISO,
    });
    expect(rejected.approvedCapabilitiesUpdate).toBeUndefined();
    expect(rejected.requiresModerationQueue).toBe(true);
    expect(rejected.verificationState).toBe('pending_review');
    expect(rejected.auditReasons).toContain(
      'COMMUNITY_CAPABILITY_EDIT_REJECTED_QUEUED',
    );

    const erAdminApproval: HospitalTrustReport = {
      reportId: 'rep-admin-cap',
      actorHash: 'hash-er-admin-1',
      actorRole: 'er_admin',
      actorTrustTier: 'er_admin',
      actionType: 'edit_capabilities',
      createdAtIso: RECENT_ISO,
      proposedCapabilities: ['cath_lab_24x7'],
    };

    const approved = evaluateHospitalTrust({
      hospital: {
        verificationState: 'unverified',
        lat: PUNE_LAT,
        lng: PUNE_LNG,
        lastVerifiedAtIso: null,
      },
      reports: [erAdminApproval],
      nowIso: NOW_ISO,
    });
    expect(approved.approvedCapabilitiesUpdate).toEqual(['cath_lab_24x7']);
    expect(approved.verificationState).toBe('er_verified');
    expect(approved.hvTrustScore).toBe(90);
  });

  it('protects against Sybil spam and remote brigading while allowing local quorum flip', () => {
    // 1 actor spamming 5 reports with identical actorHash
    const spammedReports: HospitalTrustReport[] = Array.from(
      { length: 5 },
      (_, idx) => ({
        reportId: `spam-${idx}`,
        actorHash: 'same-troll-hash',
        actorRole: 'otp_community',
        actorTrustTier: 'otp_verified',
        actionType: 'report_closed',
        createdAtIso: `2026-12-16T0${idx}:00:00.000Z`,
        reporterLat: PUNE_LAT,
        reporterLng: PUNE_LNG,
      }),
    );

    const trollBlocked = evaluateHospitalTrust({
      hospital: {
        verificationState: 'er_verified',
        lat: PUNE_LAT,
        lng: PUNE_LNG,
        lastVerifiedAtIso: RECENT_ISO,
      },
      reports: spammedReports,
      nowIso: NOW_ISO,
    });
    expect(trollBlocked.verificationState).toBe('er_verified');
    expect(trollBlocked.requiresModerationQueue).toBe(true);

    // 3 distinct remote actors (> 100 km) -> 3 * 0.2 = 0.6 < 2.5 quorum
    const remoteCoord = offsetCoords(140);
    const remoteReports: HospitalTrustReport[] = ['r1', 'r2', 'r3'].map(
      (id) => ({
        reportId: id,
        actorHash: `remote-${id}`,
        actorRole: 'otp_community',
        actorTrustTier: 'otp_verified',
        actionType: 'report_closed',
        createdAtIso: RECENT_ISO,
        reporterLat: remoteCoord.lat,
        reporterLng: remoteCoord.lng,
      }),
    );

    const remoteBlocked = evaluateHospitalTrust({
      hospital: {
        verificationState: 'er_verified',
        lat: PUNE_LAT,
        lng: PUNE_LNG,
        lastVerifiedAtIso: RECENT_ISO,
      },
      reports: remoteReports,
      nowIso: NOW_ISO,
    });
    expect(remoteBlocked.verificationState).toBe('er_verified');
    expect(remoteBlocked.auditReasons).toContain(
      'REMOTE_REPORTER_DOWNWEIGHTED',
    );

    // 3 distinct local actors (<= 25 km) -> flips er_verified to flagged_stale
    const localReports: HospitalTrustReport[] = ['l1', 'l2', 'l3'].map(
      (id) => ({
        reportId: id,
        actorHash: `local-${id}`,
        actorRole: 'otp_community',
        actorTrustTier: 'otp_verified',
        actionType: 'report_closed',
        createdAtIso: RECENT_ISO,
        reporterLat: PUNE_LAT,
        reporterLng: PUNE_LNG,
      }),
    );

    const localFlipped = evaluateHospitalTrust({
      hospital: {
        verificationState: 'er_verified',
        lat: PUNE_LAT,
        lng: PUNE_LNG,
        lastVerifiedAtIso: RECENT_ISO,
      },
      reports: localReports,
      nowIso: NOW_ISO,
    });
    expect(localFlipped.verificationState).toBe('flagged_stale');
    expect(localFlipped.hvTrustScore).toBeLessThanOrEqual(20);
  });

  it('applies time decay over 200 days without stripping er_verified state below 50', () => {
    const day200Ago = new Date(
      Date.parse(NOW_ISO) - 200 * 86_400_000,
    ).toISOString();

    const decayed = evaluateHospitalTrust({
      hospital: {
        verificationState: 'er_verified',
        lat: PUNE_LAT,
        lng: PUNE_LNG,
        lastVerifiedAtIso: day200Ago,
      },
      reports: [],
      nowIso: NOW_ISO,
    });
    expect(decayed.hvTrustScore).toBeLessThan(90);
    expect(decayed.hvTrustScore).toBeGreaterThanOrEqual(50);
    expect(decayed.verificationState).toBe('er_verified');
    expect(decayed.requiresModerationQueue).toBe(true);
  });

  it('enforces Haversine pin-fix jump guard (> 25 km rejected) and approves local pin cluster quorum', () => {
    const mumbaiJump = offsetCoords(120);
    const farPin = evaluateHospitalTrust({
      hospital: {
        verificationState: 'unverified',
        lat: PUNE_LAT,
        lng: PUNE_LNG,
        lastVerifiedAtIso: RECENT_ISO,
      },
      reports: [
        {
          reportId: 'pin-far',
          actorHash: 'u1',
          actorRole: 'otp_community',
          actorTrustTier: 'otp_verified',
          actionType: 'propose_pin_fix',
          createdAtIso: RECENT_ISO,
          proposedLat: mumbaiJump.lat,
          proposedLng: mumbaiJump.lng,
        },
      ],
      nowIso: NOW_ISO,
    });
    expect(farPin.approvedPinUpdate).toBeUndefined();
    expect(farPin.requiresModerationQueue).toBe(true);
    expect(farPin.auditReasons).toContain('PIN_FIX_JUMP_EXCEEDS_25KM_REJECTED');

    const fixA = offsetCoords(2.0, 0);
    const fixB = offsetCoords(2.3, 0);
    const clusteredPins = evaluateHospitalTrust({
      hospital: {
        verificationState: 'unverified',
        lat: PUNE_LAT,
        lng: PUNE_LNG,
        lastVerifiedAtIso: RECENT_ISO,
      },
      reports: [
        {
          reportId: 'pin-1',
          actorHash: 'u1',
          actorRole: 'otp_community',
          actorTrustTier: 'otp_verified',
          actionType: 'propose_pin_fix',
          createdAtIso: RECENT_ISO,
          reporterLat: PUNE_LAT,
          reporterLng: PUNE_LNG,
          proposedLat: fixA.lat,
          proposedLng: fixA.lng,
        },
        {
          reportId: 'pin-2',
          actorHash: 'u2',
          actorRole: 'otp_community',
          actorTrustTier: 'otp_verified',
          actionType: 'propose_pin_fix',
          createdAtIso: RECENT_ISO,
          reporterLat: PUNE_LAT,
          reporterLng: PUNE_LNG,
          proposedLat: fixB.lat,
          proposedLng: fixB.lng,
        },
      ],
      nowIso: NOW_ISO,
    });
    expect(clusteredPins.approvedPinUpdate).toBeDefined();
    expect(clusteredPins.auditReasons).toContain(
      'COMMUNITY_QUORUM_PIN_UPDATED',
    );
  });

  it('enforces anti-swatting burst detection, strike progression, and unobstructed tel:108 Invariant I3', () => {
    const verifiedCaller: CallerSessionState = {
      isOtpVerified: true,
      maskedPhone: '+91••••••4321',
      trustTier: 'otp_verified',
      falseAlertStrikes: 0,
      cooldownUntilIso: null,
    };

    const demo = evaluatePreAlertSecurity({
      caller: verifiedCaller,
      targetHospitalId: 'hosp-1',
      hospitalLat: PUNE_LAT,
      hospitalLng: PUNE_LNG,
      recentCallerAlerts15Min: 0,
      distinctAccountsTargetingHospital2Min: 0,
      totalAlertsTargetingHospital2Min: 0,
      isTrainingDemo: true,
      nowIso: NOW_ISO,
    });
    expect(demo.decision).toBe('DEMO_SIMULATED');
    expect(demo.bypassTel108Gate).toBe(true);

    const unverified = evaluatePreAlertSecurity({
      caller: {
        ...verifiedCaller,
        isOtpVerified: false,
        trustTier: 'unverified',
      },
      targetHospitalId: 'hosp-1',
      hospitalLat: PUNE_LAT,
      hospitalLng: PUNE_LNG,
      recentCallerAlerts15Min: 0,
      distinctAccountsTargetingHospital2Min: 0,
      totalAlertsTargetingHospital2Min: 0,
      isTrainingDemo: false,
      nowIso: NOW_ISO,
    });
    expect(unverified.decision).toBe('REQUIRE_OTP');
    expect(unverified.bypassTel108Gate).toBe(true);

    const brigade = evaluatePreAlertSecurity({
      caller: verifiedCaller,
      targetHospitalId: 'hosp-1',
      hospitalLat: PUNE_LAT,
      hospitalLng: PUNE_LNG,
      callerLat: PUNE_LAT,
      callerLng: PUNE_LNG,
      recentCallerAlerts15Min: 0,
      distinctAccountsTargetingHospital2Min: 3,
      totalAlertsTargetingHospital2Min: 3,
      isTrainingDemo: false,
      nowIso: NOW_ISO,
    });
    expect(brigade.decision).toBe('ANOMALY_HOLD_VERIFY');
    expect(brigade.anomalyHoldVerify).toBe(true);
    expect(brigade.bypassTel108Gate).toBe(true);

    const farCoord = offsetCoords(200);
    const remoteAnomaly = evaluatePreAlertSecurity({
      caller: verifiedCaller,
      targetHospitalId: 'hosp-1',
      hospitalLat: PUNE_LAT,
      hospitalLng: PUNE_LNG,
      callerLat: farCoord.lat,
      callerLng: farCoord.lng,
      recentCallerAlerts15Min: 0,
      distinctAccountsTargetingHospital2Min: 1,
      totalAlertsTargetingHospital2Min: 1,
      isTrainingDemo: false,
      nowIso: NOW_ISO,
    });
    expect(remoteAnomaly.decision).toBe('ANOMALY_HOLD_VERIFY');
    expect(remoteAnomaly.anomalyHoldVerify).toBe(true);

    const strike1 = evaluatePreAlertSecurity({
      caller: verifiedCaller,
      targetHospitalId: 'hosp-1',
      hospitalLat: PUNE_LAT,
      hospitalLng: PUNE_LNG,
      recentCallerAlerts15Min: 0,
      distinctAccountsTargetingHospital2Min: 1,
      totalAlertsTargetingHospital2Min: 1,
      isTrainingDemo: false,
      nowIso: NOW_ISO,
      erFeedbackOutcome: 'MALICIOUS_FALSE_ALARM',
    });
    expect(strike1.decision).toBe('BLOCK_COOLDOWN');
    expect(strike1.updatedStrikeCount).toBe(1);
    expect(strike1.updatedTrustTier).toBe('cooldown');
    expect(strike1.bypassTel108Gate).toBe(true);

    const strike2 = evaluatePreAlertSecurity({
      caller: {
        ...verifiedCaller,
        falseAlertStrikes: 1,
        trustTier: 'cooldown',
      },
      targetHospitalId: 'hosp-1',
      hospitalLat: PUNE_LAT,
      hospitalLng: PUNE_LNG,
      recentCallerAlerts15Min: 0,
      distinctAccountsTargetingHospital2Min: 1,
      totalAlertsTargetingHospital2Min: 1,
      isTrainingDemo: false,
      nowIso: NOW_ISO,
      erFeedbackOutcome: 'MALICIOUS_FALSE_ALARM',
    });
    expect(strike2.decision).toBe('BLOCK_COOLDOWN');
    expect(strike2.updatedStrikeCount).toBe(2);
    expect(strike2.updatedTrustTier).toBe('suspended');
    expect(strike2.bypassTel108Gate).toBe(true);

    const genuineMistake = evaluatePreAlertSecurity({
      caller: verifiedCaller,
      targetHospitalId: 'hosp-1',
      hospitalLat: PUNE_LAT,
      hospitalLng: PUNE_LNG,
      recentCallerAlerts15Min: 0,
      distinctAccountsTargetingHospital2Min: 1,
      totalAlertsTargetingHospital2Min: 1,
      isTrainingDemo: false,
      nowIso: NOW_ISO,
      erFeedbackOutcome: 'GENUINE_MISTAKE_NON_URGENT',
    });
    expect(genuineMistake.updatedStrikeCount).toBe(0);
    expect(genuineMistake.decision).toBe('ALLOW_FAST_DISPATCH');

    // Pure determinism check
    const cleanA = evaluatePreAlertSecurity({
      caller: verifiedCaller,
      targetHospitalId: 'hosp-1',
      hospitalLat: PUNE_LAT,
      hospitalLng: PUNE_LNG,
      callerLat: PUNE_LAT,
      callerLng: PUNE_LNG,
      recentCallerAlerts15Min: 0,
      distinctAccountsTargetingHospital2Min: 1,
      totalAlertsTargetingHospital2Min: 1,
      isTrainingDemo: false,
      nowIso: NOW_ISO,
    });
    const cleanB = evaluatePreAlertSecurity({
      caller: verifiedCaller,
      targetHospitalId: 'hosp-1',
      hospitalLat: PUNE_LAT,
      hospitalLng: PUNE_LNG,
      callerLat: PUNE_LAT,
      callerLng: PUNE_LNG,
      recentCallerAlerts15Min: 0,
      distinctAccountsTargetingHospital2Min: 1,
      totalAlertsTargetingHospital2Min: 1,
      isTrainingDemo: false,
      nowIso: NOW_ISO,
    });
    expect(cleanA).toEqual(cleanB);
  });
});
