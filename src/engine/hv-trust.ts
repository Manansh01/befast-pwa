import type { HospitalCapability } from '../types/emergency';
import type {
  HospitalTrustInput,
  HospitalTrustReport,
  HospitalTrustResult,
  TrustActorRole,
  VerificationState,
} from '../types/hospital';
import type {
  PreAlertSecurityInput,
  PreAlertSecurityResult,
  TrustTier,
} from '../types/prealert';

const EARTH_RADIUS_KM = 6371;
const MS_PER_DAY = 86_400_000;
const MS_PER_HOUR = 3_600_000;
const REPORT_WINDOW_DAYS = 90;
const FUTURE_SKEW_TOLERANCE_MS = 5 * 60 * 1000;

const MAX_COMMUNITY_PIN_JUMP_KM = 25;
const PIN_CLUSTER_RADIUS_KM = 1.0;
const REMOTE_REPORTER_KM = 100;
const LOCAL_REPORTER_KM = 25;
const REMOTE_CALLER_ANOMALY_KM = 150;

const VALID_CAPABILITIES: ReadonlySet<HospitalCapability> = new Set([
  'stroke_center',
  'thrombectomy_24x7',
  'cath_lab_24x7',
  'respiratory_icu',
  'trauma_level_1',
  'stabilization_basic',
]);

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 1000) / 1000;
}

function parseValidCoords(
  lat: number | undefined,
  lng: number | undefined,
): { lat: number; lng: number } | null {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

function parseIsoMs(iso: string | null | undefined): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function isAuthoritativeRole(role: TrustActorRole): boolean {
  return role === 'official_registry' || role === 'er_admin';
}

function normalizePhone(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const digits = raw.replace(/[^\d+]/g, '');
  const numericOnly = digits.replace(/\+/g, '');
  if (numericOnly.length < 8 || numericOnly.length > 13) return null;
  return digits;
}

function sanitizeCapabilities(
  caps: readonly HospitalCapability[] | undefined,
): HospitalCapability[] | null {
  if (!Array.isArray(caps) || caps.length === 0) return null;
  const valid: HospitalCapability[] = [];
  for (const c of caps) {
    if (VALID_CAPABILITIES.has(c) && !valid.includes(c)) {
      valid.push(c);
    }
  }
  return valid.length > 0 ? valid : null;
}

function computeReportWeight(
  report: HospitalTrustReport,
  hospitalLat: number,
  hospitalLng: number,
): { weight: number; isRemote: boolean; ignoredReason?: string } {
  if (isAuthoritativeRole(report.actorRole)) {
    if (
      report.actorTrustTier === 'suspended' ||
      report.actorTrustTier === 'cooldown'
    ) {
      return {
        weight: 0,
        isRemote: false,
        ignoredReason: 'AUTHORITATIVE_ACTOR_RESTRICTED',
      };
    }
    return { weight: 10.0, isRemote: false };
  }

  // Community actor must be OTP-verified and not restricted
  if (report.actorTrustTier !== 'otp_verified') {
    return {
      weight: 0,
      isRemote: false,
      ignoredReason: 'COMMUNITY_ACTOR_NOT_OTP_VERIFIED',
    };
  }

  const reporterCoords = parseValidCoords(
    report.reporterLat,
    report.reporterLng,
  );
  const hospitalCoords = parseValidCoords(hospitalLat, hospitalLng);
  if (reporterCoords && hospitalCoords) {
    const distKm = haversineKm(
      reporterCoords.lat,
      reporterCoords.lng,
      hospitalCoords.lat,
      hospitalCoords.lng,
    );
    if (distKm <= LOCAL_REPORTER_KM) return { weight: 1.0, isRemote: false };
    if (distKm <= REMOTE_REPORTER_KM) return { weight: 0.75, isRemote: false };
    return { weight: 0.2, isRemote: true };
  }

  return { weight: 0.65, isRemote: false };
}

function computeTimeDecay(ageDays: number): number {
  if (ageDays <= 90) return 0;
  if (ageDays <= 180) return ((ageDays - 90) / 90) * 15;
  if (ageDays <= 365) return 15 + ((ageDays - 180) / 185) * 15;
  return 35;
}

function baselineScoreForState(
  state: VerificationState,
  dataSource: string | undefined,
): number {
  if (state === 'er_verified') {
    const src = (dataSource ?? '').toLowerCase();
    return src.includes('hfr') ||
      src.includes('official') ||
      src.includes('gov')
      ? 92
      : 90;
  }
  if (state === 'community_confirmed') return 72;
  if (state === 'pending_review') return 50;
  if (state === 'unverified') return 45;
  return 15; // flagged_stale
}

function roundScore(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function uniqueStrings(items: string[]): string[] {
  return Array.from(new Set(items));
}

// ============================================================================
// PART A: evaluateHospitalTrust (Split-Permission + Multi-Report Consensus)
// ============================================================================

/**
 * Algorithm #4A — Hospital Verification Trust & Split-Permission Consensus.
 * Portable pure engine preventing single-troll/Sybil attacks and blocking
 * community tampering of authoritative clinical capability tags.
 */
export function evaluateHospitalTrust(
  input: HospitalTrustInput,
): HospitalTrustResult {
  const { hospital, reports, nowIso } = input;
  const nowMs = parseIsoMs(nowIso);
  const auditReasons: string[] = [];

  const initialState: VerificationState =
    hospital.verificationState ?? 'unverified';
  let finalState: VerificationState = initialState;
  let requiresModerationQueue = false;
  let approvedPhoneUpdate: string | undefined;
  let approvedPinUpdate: { lat: number; lng: number } | undefined;
  let approvedCapabilitiesUpdate: HospitalCapability[] | undefined;

  if (nowMs === null) {
    auditReasons.push('INVALID_NOW_ISO_FALLBACK');
    return {
      hvTrustScore: roundScore(
        hospital.hvTrustScore ??
          baselineScoreForState(initialState, hospital.dataSource),
      ),
      verificationState: initialState,
      requiresModerationQueue: true,
      auditReasons,
    };
  }

  // 1. Filter valid reports within evaluation window & sort newest-first deterministically
  interface WeightedReport {
    report: HospitalTrustReport;
    createdMs: number;
    weight: number;
    isRemote: boolean;
  }

  const validReports: WeightedReport[] = [];
  for (const report of reports) {
    const createdMs = parseIsoMs(report.createdAtIso);
    if (createdMs === null) {
      auditReasons.push('INVALID_REPORT_TIMESTAMP_SKIPPED');
      continue;
    }
    if (createdMs > nowMs + FUTURE_SKEW_TOLERANCE_MS) {
      auditReasons.push('FUTURE_REPORT_TIMESTAMP_REJECTED');
      continue;
    }
    if ((nowMs - createdMs) / MS_PER_DAY > REPORT_WINDOW_DAYS) {
      continue;
    }

    const { weight, isRemote, ignoredReason } = computeReportWeight(
      report,
      hospital.lat,
      hospital.lng,
    );
    if (weight <= 0) {
      if (ignoredReason) auditReasons.push(ignoredReason);
      continue;
    }
    if (isRemote) auditReasons.push('REMOTE_REPORTER_DOWNWEIGHTED');

    validReports.push({ report, createdMs, weight, isRemote });
  }

  validReports.sort((a, b) => {
    if (b.createdMs !== a.createdMs) return b.createdMs - a.createdMs;
    return a.report.reportId.localeCompare(b.report.reportId);
  });

  let effectiveVerifiedMs = parseIsoMs(hospital.lastVerifiedAtIso);

  // 2. STRICT SPLIT AUTHORITY: Capability Mutations (edit_capabilities)
  const capReports = validReports.filter(
    (r) => r.report.actionType === 'edit_capabilities',
  );
  const authCapReport = capReports.find((r) =>
    isAuthoritativeRole(r.report.actorRole),
  );
  const communityCapAttempt = capReports.some(
    (r) => r.report.actorRole === 'otp_community',
  );

  if (communityCapAttempt) {
    requiresModerationQueue = true;
    auditReasons.push('COMMUNITY_CAPABILITY_EDIT_REJECTED_QUEUED');
    if (initialState === 'unverified') {
      finalState = 'pending_review';
    }
  }

  if (authCapReport) {
    const sanitized = sanitizeCapabilities(
      authCapReport.report.proposedCapabilities,
    );
    if (sanitized) {
      approvedCapabilitiesUpdate = sanitized;
      finalState = 'er_verified';
      effectiveVerifiedMs = Math.max(
        effectiveVerifiedMs ?? 0,
        authCapReport.createdMs,
      );
      auditReasons.push('AUTHORITATIVE_CAPABILITIES_APPROVED');
    } else {
      requiresModerationQueue = true;
      auditReasons.push('AUTHORITATIVE_CAPABILITIES_INVALID_EMPTY');
    }
  }

  // 3. STATUS CONSENSUS (confirm_open vs report_closed / report_phone_bad)
  const statusActions = new Set([
    'confirm_open',
    'report_closed',
    'report_phone_bad',
  ]);
  const statusReports = validReports.filter((r) =>
    statusActions.has(r.report.actionType),
  );

  // Deduplicate by actorHash (keep newest status report per actor -> Sybil-safe)
  const latestStatusByActor = new Map<string, WeightedReport>();
  for (const wr of statusReports) {
    if (!latestStatusByActor.has(wr.report.actorHash)) {
      latestStatusByActor.set(wr.report.actorHash, wr);
    }
  }

  const dedupedStatus = Array.from(latestStatusByActor.values());
  const latestAuthStatus = dedupedStatus
    .filter((w) => isAuthoritativeRole(w.report.actorRole))
    .sort((a, b) => b.createdMs - a.createdMs)[0];

  const communityStatus = dedupedStatus.filter(
    (w) => w.report.actorRole === 'otp_community',
  );
  const effectiveCommunityStatus = latestAuthStatus
    ? communityStatus.filter((w) => w.createdMs > latestAuthStatus.createdMs)
    : communityStatus;

  let posActors = 0;
  let posWeight = 0;
  let negActors = 0;
  let negWeight = 0;

  for (const w of effectiveCommunityStatus) {
    if (w.report.actionType === 'confirm_open') {
      posActors += 1;
      posWeight += w.weight;
    } else {
      negActors += 1;
      negWeight += w.weight;
    }
  }

  if (latestAuthStatus) {
    effectiveVerifiedMs = Math.max(
      effectiveVerifiedMs ?? 0,
      latestAuthStatus.createdMs,
    );
    if (latestAuthStatus.report.actionType === 'confirm_open') {
      finalState = 'er_verified';
      auditReasons.push('AUTHORITATIVE_CONFIRM_OPEN');
    } else {
      finalState = 'flagged_stale';
      requiresModerationQueue = true;
      auditReasons.push('AUTHORITATIVE_FLAGGED_STALE');
    }
  }

  // Evaluate community consensus on top of current state
  const isProtectedErVerified = finalState === 'er_verified';
  const minNegActors = isProtectedErVerified ? 3 : 2;
  const minNegWeight = isProtectedErVerified ? 2.5 : 1.5;

  let scoreReportDelta = 0;

  if (
    negActors >= minNegActors &&
    negWeight >= minNegWeight &&
    negWeight >= posWeight * 2
  ) {
    finalState = 'flagged_stale';
    requiresModerationQueue = true;
    scoreReportDelta -= 25;
    auditReasons.push('COMMUNITY_QUORUM_FLAGGED_STALE');
  } else if (
    negActors > 0 &&
    posActors > 0 &&
    negWeight >= 1.0 &&
    posWeight >= 1.0
  ) {
    requiresModerationQueue = true;
    scoreReportDelta -= 8;
    auditReasons.push('COMMUNITY_SPLIT_DISPUTE_QUEUED');
  } else if (negActors > 0) {
    requiresModerationQueue = true;
    scoreReportDelta -= Math.min(10, Math.round(negWeight * 4));
    auditReasons.push('LOW_QUORUM_NEGATIVE_QUEUED_NO_FLIP');
  } else if (
    !isProtectedErVerified &&
    posActors >= 2 &&
    posWeight >= 1.5 &&
    posWeight >= negWeight * 2
  ) {
    finalState = 'community_confirmed';
    const newestPosMs = Math.max(
      ...effectiveCommunityStatus.map((w) => w.createdMs),
    );
    effectiveVerifiedMs = Math.max(effectiveVerifiedMs ?? 0, newestPosMs);
    scoreReportDelta += Math.min(8, Math.round(posWeight * 3));
    auditReasons.push('COMMUNITY_QUORUM_CONFIRMED_OPEN');
  } else if (posActors > 0) {
    scoreReportDelta += Math.min(4, Math.round(posWeight * 2));
  }

  // 4. PHONE UPDATE CONSENSUS
  const phoneCandidates = validReports.filter(
    (r) =>
      (r.report.actionType === 'report_phone_bad' ||
        r.report.actionType === 'confirm_open') &&
      r.report.proposedPhone,
  );
  const authPhone = phoneCandidates.find((r) =>
    isAuthoritativeRole(r.report.actorRole),
  );
  if (authPhone) {
    const clean = normalizePhone(authPhone.report.proposedPhone);
    if (clean) {
      approvedPhoneUpdate = clean;
      auditReasons.push('AUTHORITATIVE_PHONE_UPDATED');
    }
  } else {
    const byActorPhone = new Map<string, { phone: string; weight: number }>();
    for (const r of phoneCandidates) {
      if (r.report.actorRole !== 'otp_community') continue;
      if (byActorPhone.has(r.report.actorHash)) continue;
      const clean = normalizePhone(r.report.proposedPhone);
      if (!clean) {
        auditReasons.push('INVALID_PROPOSED_PHONE_IGNORED');
        continue;
      }
      byActorPhone.set(r.report.actorHash, { phone: clean, weight: r.weight });
    }

    const tally = new Map<string, { actors: number; weight: number }>();
    for (const entry of byActorPhone.values()) {
      const prev = tally.get(entry.phone) ?? { actors: 0, weight: 0 };
      tally.set(entry.phone, {
        actors: prev.actors + 1,
        weight: prev.weight + entry.weight,
      });
    }

    const reqPhoneActors = isProtectedErVerified ? 3 : 2;
    const reqPhoneWeight = isProtectedErVerified ? 2.5 : 1.5;
    const winningPhone = Array.from(tally.entries())
      .filter(
        ([, v]) => v.actors >= reqPhoneActors && v.weight >= reqPhoneWeight,
      )
      .sort((a, b) => b[1].weight - a[1].weight || a[0].localeCompare(b[0]))[0];

    if (winningPhone) {
      approvedPhoneUpdate = winningPhone[0];
      auditReasons.push('COMMUNITY_QUORUM_PHONE_UPDATED');
    } else if (byActorPhone.size > 0) {
      requiresModerationQueue = true;
      auditReasons.push('PHONE_PROPOSAL_PENDING_QUORUM');
    }
  }

  // 5. HAVERSINE PIN-FIX BOUNDS & CLUSTER QUORUM
  const hospitalCoords = parseValidCoords(hospital.lat, hospital.lng);
  const pinReports = validReports.filter(
    (r) => r.report.actionType === 'propose_pin_fix',
  );
  const authPin = pinReports.find((r) =>
    isAuthoritativeRole(r.report.actorRole),
  );
  const authPinCoords = authPin
    ? parseValidCoords(authPin.report.proposedLat, authPin.report.proposedLng)
    : null;

  if (authPin && authPinCoords) {
    approvedPinUpdate = {
      lat: Math.round(authPinCoords.lat * 1e6) / 1e6,
      lng: Math.round(authPinCoords.lng * 1e6) / 1e6,
    };
    if (hospitalCoords) {
      const jump = haversineKm(
        hospitalCoords.lat,
        hospitalCoords.lng,
        authPinCoords.lat,
        authPinCoords.lng,
      );
      if (jump > MAX_COMMUNITY_PIN_JUMP_KM) {
        auditReasons.push('AUTHORITATIVE_LARGE_PIN_SHIFT');
      }
    }
    auditReasons.push('AUTHORITATIVE_PIN_UPDATED');
  } else {
    const validCommunityPins: Array<{
      actorHash: string;
      lat: number;
      lng: number;
      weight: number;
    }> = [];
    const seenPinActor = new Set<string>();

    for (const r of pinReports) {
      if (r.report.actorRole !== 'otp_community') continue;
      if (seenPinActor.has(r.report.actorHash)) continue;
      seenPinActor.add(r.report.actorHash);

      const proposed = parseValidCoords(
        r.report.proposedLat,
        r.report.proposedLng,
      );
      if (!proposed) {
        requiresModerationQueue = true;
        auditReasons.push('PIN_FIX_INVALID_COORDS_REJECTED');
        continue;
      }

      if (hospitalCoords) {
        const jumpKm = haversineKm(
          hospitalCoords.lat,
          hospitalCoords.lng,
          proposed.lat,
          proposed.lng,
        );
        if (jumpKm > MAX_COMMUNITY_PIN_JUMP_KM) {
          requiresModerationQueue = true;
          auditReasons.push('PIN_FIX_JUMP_EXCEEDS_25KM_REJECTED');
          continue;
        }
      }

      validCommunityPins.push({
        actorHash: r.report.actorHash,
        lat: proposed.lat,
        lng: proposed.lng,
        weight: r.weight,
      });
    }

    let bestCluster: typeof validCommunityPins = [];
    let bestClusterWeight = 0;

    for (const seed of validCommunityPins) {
      const cluster = validCommunityPins.filter(
        (p) =>
          haversineKm(seed.lat, seed.lng, p.lat, p.lng) <=
          PIN_CLUSTER_RADIUS_KM,
      );
      const totalW = cluster.reduce((sum, p) => sum + p.weight, 0);
      if (cluster.length >= 2 && totalW >= 1.5 && totalW > bestClusterWeight) {
        bestCluster = cluster;
        bestClusterWeight = totalW;
      }
    }

    if (bestCluster.length >= 2 && bestClusterWeight >= 1.5) {
      const avgLat =
        bestCluster.reduce((s, p) => s + p.lat * p.weight, 0) /
        bestClusterWeight;
      const avgLng =
        bestCluster.reduce((s, p) => s + p.lng * p.weight, 0) /
        bestClusterWeight;
      approvedPinUpdate = {
        lat: Math.round(avgLat * 1e6) / 1e6,
        lng: Math.round(avgLng * 1e6) / 1e6,
      };
      auditReasons.push('COMMUNITY_QUORUM_PIN_UPDATED');
    } else if (validCommunityPins.length > 0) {
      requiresModerationQueue = true;
      auditReasons.push('PIN_FIX_PENDING_QUORUM_OR_DISPERSED');
    }
  }

  // 6. TIME DECAY & FINAL HV-TRUST SCORE (0..100)
  const ageDays =
    effectiveVerifiedMs !== null
      ? Math.max(0, (nowMs - effectiveVerifiedMs) / MS_PER_DAY)
      : 365;

  const decay = computeTimeDecay(ageDays);
  if (ageDays > 180) {
    requiresModerationQueue = true;
    auditReasons.push('VERIFICATION_AGE_OVER_180D_DECAY');
  } else if (ageDays > 90) {
    auditReasons.push('VERIFICATION_AGE_OVER_90D_DECAY');
  }

  const baseScore = baselineScoreForState(finalState, hospital.dataSource);
  let computedScore = baseScore - decay + scoreReportDelta;

  if (finalState === 'er_verified' && negActors === 0) {
    computedScore = Math.max(50, computedScore);
  }
  if (finalState === 'flagged_stale') {
    computedScore = Math.min(20, computedScore);
  }

  return {
    hvTrustScore: roundScore(computedScore),
    verificationState: finalState,
    ...(approvedPhoneUpdate ? { approvedPhoneUpdate } : {}),
    ...(approvedPinUpdate ? { approvedPinUpdate } : {}),
    ...(approvedCapabilitiesUpdate ? { approvedCapabilitiesUpdate } : {}),
    requiresModerationQueue,
    auditReasons: uniqueStrings(auditReasons),
  };
}

// ============================================================================
// PART B: evaluatePreAlertSecurity (Caller Trust & Anti-Swatting Gate)
// ============================================================================

/**
 * Algorithm #4B — Caller Trust & Anti-Swatting Pre-Alert Security Gate.
 * Detects multi-account swatting bursts and applies progressive strike cooldowns
 * while guaranteeing tel:108 access remains completely unobstructed (Invariant I3).
 */
export function evaluatePreAlertSecurity(
  input: PreAlertSecurityInput,
): PreAlertSecurityResult {
  const {
    caller,
    targetHospitalId,
    hospitalLat,
    hospitalLng,
    callerLat,
    callerLng,
    recentCallerAlerts15Min,
    distinctAccountsTargetingHospital2Min,
    totalAlertsTargetingHospital2Min,
    isTrainingDemo,
    nowIso,
    erFeedbackOutcome,
  } = input;

  const reasons: string[] = [];
  const nowMs = parseIsoMs(nowIso);
  let updatedStrikeCount = Math.max(0, Math.floor(caller.falseAlertStrikes));
  let cooldownApplied = false;
  let cooldownUntilIso: string | null = caller.cooldownUntilIso ?? null;
  let updatedTrustTier: TrustTier = caller.trustTier;

  // Invariant I3: bypassTel108Gate is ALWAYS true on every branch.

  // 1. Safe Training / Demo Mode
  if (isTrainingDemo) {
    return {
      decision: 'DEMO_SIMULATED',
      anomalyHoldVerify: false,
      updatedStrikeCount,
      cooldownApplied: false,
      cooldownUntilIso,
      updatedTrustTier,
      bypassTel108Gate: true,
      reasons: ['TRAINING_DEMO_SIMULATED'],
    };
  }

  // 2. Post-Alert ER False-Alarm Strike Evaluation
  if (erFeedbackOutcome === 'MALICIOUS_FALSE_ALARM') {
    updatedStrikeCount += 1;
    cooldownApplied = true;
    if (updatedStrikeCount >= 2) {
      updatedTrustTier = 'suspended';
      cooldownUntilIso =
        nowMs !== null
          ? new Date(nowMs + 30 * MS_PER_DAY).toISOString()
          : cooldownUntilIso;
      reasons.push('MALICIOUS_FALSE_ALARM_STRIKE_SUSPENDED');
    } else {
      updatedTrustTier = 'cooldown';
      cooldownUntilIso =
        nowMs !== null
          ? new Date(nowMs + 24 * MS_PER_HOUR).toISOString()
          : cooldownUntilIso;
      reasons.push('MALICIOUS_FALSE_ALARM_STRIKE_1_COOLDOWN_24H');
    }

    return {
      decision: 'BLOCK_COOLDOWN',
      anomalyHoldVerify: false,
      updatedStrikeCount,
      cooldownApplied,
      cooldownUntilIso,
      updatedTrustTier,
      bypassTel108Gate: true,
      reasons,
    };
  } else if (erFeedbackOutcome === 'GENUINE_MISTAKE_NON_URGENT') {
    reasons.push('GENUINE_MISTAKE_NO_STRIKE_PENALTY');
  }

  // 3. Suspended / Active Cooldown / Single-Caller Spam Burst -> BLOCK_COOLDOWN
  const cooldownMs = parseIsoMs(caller.cooldownUntilIso);
  const isCooldownActive =
    caller.trustTier === 'cooldown' &&
    cooldownMs !== null &&
    nowMs !== null &&
    cooldownMs > nowMs;

  if (caller.trustTier === 'suspended') {
    reasons.push('CALLER_ACCOUNT_SUSPENDED');
    return {
      decision: 'BLOCK_COOLDOWN',
      anomalyHoldVerify: false,
      updatedStrikeCount,
      cooldownApplied: false,
      cooldownUntilIso,
      updatedTrustTier: 'suspended',
      bypassTel108Gate: true,
      reasons,
    };
  }

  if (isCooldownActive) {
    reasons.push('CALLER_ACTIVE_COOLDOWN');
    return {
      decision: 'BLOCK_COOLDOWN',
      anomalyHoldVerify: false,
      updatedStrikeCount,
      cooldownApplied: false,
      cooldownUntilIso,
      updatedTrustTier: 'cooldown',
      bypassTel108Gate: true,
      reasons,
    };
  }

  if (recentCallerAlerts15Min >= 3 && caller.trustTier !== 'er_admin') {
    cooldownApplied = true;
    updatedTrustTier = 'cooldown';
    cooldownUntilIso =
      nowMs !== null
        ? new Date(nowMs + 2 * MS_PER_HOUR).toISOString()
        : cooldownUntilIso;
    reasons.push('CALLER_15MIN_RATE_LIMIT_EXCEEDED');
    return {
      decision: 'BLOCK_COOLDOWN',
      anomalyHoldVerify: false,
      updatedStrikeCount,
      cooldownApplied,
      cooldownUntilIso,
      updatedTrustTier,
      bypassTel108Gate: true,
      reasons,
    };
  }

  // 4. Unverified Caller -> REQUIRE_OTP (108 call remains unblocked)
  if (!caller.isOtpVerified || caller.trustTier === 'unverified') {
    reasons.push('OTP_VERIFICATION_REQUIRED_FOR_PREALERT');
    return {
      decision: 'REQUIRE_OTP',
      anomalyHoldVerify: false,
      updatedStrikeCount,
      cooldownApplied: false,
      cooldownUntilIso,
      updatedTrustTier: 'unverified',
      bypassTel108Gate: true,
      reasons,
    };
  }

  // 5. Anti-Swatting / Brigading Burst & Geo-Anomaly -> ANOMALY_HOLD_VERIFY
  const anomalyReasons: string[] = [];

  if (!targetHospitalId || !targetHospitalId.trim()) {
    anomalyReasons.push('MISSING_TARGET_HOSPITAL_ID');
  }
  if (distinctAccountsTargetingHospital2Min >= 3) {
    anomalyReasons.push(
      `HOSPITAL_BRIGADE_BURST_${distinctAccountsTargetingHospital2Min}_ACCOUNTS_2M`,
    );
  }
  if (totalAlertsTargetingHospital2Min >= 5) {
    anomalyReasons.push(
      `HOSPITAL_VOLUME_FLOOD_${totalAlertsTargetingHospital2Min}_ALERTS_2M`,
    );
  }
  if (recentCallerAlerts15Min >= 2 && caller.trustTier !== 'er_admin') {
    anomalyReasons.push('CALLER_REPEAT_ALERT_15M');
  }
  if (updatedStrikeCount >= 1) {
    anomalyReasons.push('CALLER_PRIOR_FALSE_ALERT_STRIKE_SCRUTINY');
  }

  const callerCoords = parseValidCoords(callerLat, callerLng);
  const hospitalCoords = parseValidCoords(hospitalLat, hospitalLng);
  if (caller.trustTier !== 'er_admin' && callerCoords && hospitalCoords) {
    const distKm = haversineKm(
      callerCoords.lat,
      callerCoords.lng,
      hospitalCoords.lat,
      hospitalCoords.lng,
    );
    if (distKm > REMOTE_CALLER_ANOMALY_KM) {
      anomalyReasons.push('REMOTE_CALLER_DISTANCE_OVER_150KM');
    }
  }

  if (anomalyReasons.length > 0) {
    return {
      decision: 'ANOMALY_HOLD_VERIFY',
      anomalyHoldVerify: true,
      updatedStrikeCount,
      cooldownApplied: false,
      cooldownUntilIso,
      updatedTrustTier,
      bypassTel108Gate: true,
      reasons: uniqueStrings([...reasons, ...anomalyReasons]),
    };
  }

  // 6. Clean Verified Fast Dispatch
  return {
    decision: 'ALLOW_FAST_DISPATCH',
    anomalyHoldVerify: false,
    updatedStrikeCount,
    cooldownApplied: false,
    cooldownUntilIso,
    updatedTrustTier,
    bypassTel108Gate: true,
    reasons: uniqueStrings([...reasons, 'VERIFIED_FAST_DISPATCH']),
  };
}
