import { MAX_HOSPITAL_SEARCH_RADIUS_KM } from '../constants/app';
import type {
  ClinicalTriageVector,
  HospitalCapability,
} from '../types/emergency';
import type {
  CapabilityMatch,
  CapableHospitalResult,
  EmergencyHospital,
  GHCWROptions,
  GhcwrLocationInput,
  HospitalRationaleTag,
  VerificationState,
} from '../types/hospital';
import { buildSafeMapsUrl, buildSafeTelUri } from '../utils/passport';

const EARTH_RADIUS_KM = 6371;

const CAPABILITY_LABELS: Record<HospitalCapability, string> = {
  stroke_center: '24x7 Stroke CT/Thrombolysis',
  thrombectomy_24x7: '24x7 Thrombectomy',
  cath_lab_24x7: '24x7 Cath Lab',
  respiratory_icu: 'Respiratory ICU/Ventilator',
  trauma_level_1: 'Level-1 Trauma Unit',
  stabilization_basic: 'Emergency Stabilization',
};

const CAPABILITY_PATTERNS: ReadonlyArray<[HospitalCapability, RegExp]> = [
  [
    'thrombectomy_24x7',
    /\b(thrombectomy|evt|neuro[\s-]?interven|mechanical\s+clot|comprehensive\s+stroke)\b/i,
  ],
  ['stroke_center', /\b(stroke|ct\s*scan|thromboly|tpa|tnk|neurology)\b/i],
  [
    'cath_lab_24x7',
    /\b(cath\s*lab|angioplast|pci|stemi|cardiac|cardiology|ccu)\b/i,
  ],
  [
    'respiratory_icu',
    /\b(icu|ventilat|pulmon|respirat|critical\s+care|nicu|picu)\b/i,
  ],
  [
    'trauma_level_1',
    /\b(trauma|neurosurg|level[\s-]?1|polytrauma|burn\s*unit|blood\s*bank)\b/i,
  ],
  [
    'stabilization_basic',
    /\b(stabiliz|emergency|casualty|phc|chc|24[\s*x×]7)\b/i,
  ],
];

/** Honest offline Haversine distance in km (rounded to 2 decimals). */
export function haversineKm(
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
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

/**
 * Capability inference fallback:
 * 1. Authoritative capabilityTags when populated.
 * 2. Legacy strokeTier + capabilities text regex inference otherwise.
 */
export function inferHospitalCapabilities(
  hospital: EmergencyHospital,
): Set<HospitalCapability> {
  const out = new Set<HospitalCapability>();

  if (hospital.capabilityTags && hospital.capabilityTags.length > 0) {
    for (const tag of hospital.capabilityTags) out.add(tag);
    if (
      hospital.facilityTier === 'tertiary_comprehensive' ||
      hospital.facilityTier === 'district_secondary'
    ) {
      out.add('stabilization_basic');
    }
    return out;
  }

  out.add('stabilization_basic');
  if (hospital.strokeTier === 'comprehensive') {
    out.add('stroke_center');
    out.add('thrombectomy_24x7');
  } else if (hospital.strokeTier === 'primary') {
    out.add('stroke_center');
  }

  const text = hospital.capabilities ?? '';
  for (const [cap, pattern] of CAPABILITY_PATTERNS) {
    if (pattern.test(text)) {
      out.add(cap);
      if (cap === 'thrombectomy_24x7') out.add('stroke_center');
    }
  }
  return out;
}

function resolveVerificationState(
  hospital: EmergencyHospital,
): VerificationState {
  if (hospital.verificationState) return hospital.verificationState;
  return hospital.verified ? 'er_verified' : 'unverified';
}

function hasValidCoords(
  lat: number | undefined,
  lng: number | undefined,
): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function getLocationCoords(
  location: GhcwrLocationInput,
): { lat: number; lng: number } | null {
  if (location.mode === 'none') return null;
  if (
    hasValidCoords(location.lat, location.lng) &&
    typeof location.lat === 'number' &&
    typeof location.lng === 'number'
  ) {
    return { lat: location.lat, lng: location.lng };
  }
  return null;
}

/** Handles both string area names and structured HospitalArea ({ key, en, hi, mr }) records. */
function extractAreaTokens(entry: unknown): string[] {
  if (typeof entry === 'string') {
    const trimmed = entry.trim().toLowerCase();
    return trimmed ? [trimmed] : [];
  }
  if (entry && typeof entry === 'object') {
    const rec = entry as Record<string, unknown>;
    const tokens: string[] = [];
    for (const key of [
      'key',
      'en',
      'hi',
      'mr',
      'id',
      'name',
      'label',
      'area',
      'slug',
    ]) {
      const val = rec[key];
      if (typeof val === 'string' && val.trim()) {
        tokens.push(val.trim().toLowerCase());
      }
    }
    return tokens;
  }
  return [];
}

function matchesSelectedArea(
  hospital: EmergencyHospital,
  location: GhcwrLocationInput,
): boolean {
  if (location.mode === 'none' || !location.area) return false;
  const targetTokens = new Set(extractAreaTokens(location.area));
  if (targetTokens.size === 0) return false;

  const hospitalTokens: string[] = [
    ...extractAreaTokens(hospital.area),
    ...(Array.isArray(hospital.areas)
      ? hospital.areas.flatMap((a) => extractAreaTokens(a))
      : []),
  ];

  return hospitalTokens.some((token) => targetTokens.has(token));
}

function buildMapsDirectionsUrl(
  hospital: EmergencyHospital,
  location: GhcwrLocationInput,
): string {
  if (!hasValidCoords(hospital.lat, hospital.lng)) {
    return buildSafeMapsUrl(hospital.lat, hospital.lng);
  }
  const dest = `${encodeURIComponent(String(hospital.lat))},${encodeURIComponent(String(hospital.lng))}`;
  if (location.mode === 'gps' && hasValidCoords(location.lat, location.lng)) {
    const origin = `${encodeURIComponent(String(location.lat))},${encodeURIComponent(String(location.lng))}`;
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=driving`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`;
}

function buildTelUri(hospital: EmergencyHospital): string {
  const rawPhone = hospital.emergencyPhone || hospital.phone || '';
  return buildSafeTelUri(rawPhone);
}

function classifyCapabilityMatch(
  hospitalCaps: Set<HospitalCapability>,
  triageVector: ClinicalTriageVector,
): { match: CapabilityMatch; missingSpecialties: HospitalCapability[] } {
  const requiredSpec = triageVector.requiredCapabilities.filter(
    (c) => c !== 'stabilization_basic',
  );

  if (requiredSpec.length === 0) {
    return {
      match:
        hospitalCaps.has('stabilization_basic') || hospitalCaps.size > 0
          ? 'full'
          : 'mismatch',
      missingSpecialties: [],
    };
  }

  const missingSpecialties = requiredSpec.filter(
    (req) => !hospitalCaps.has(req),
  );
  const matchedCount = requiredSpec.length - missingSpecialties.length;

  if (matchedCount === requiredSpec.length) {
    return { match: 'full', missingSpecialties: [] };
  }
  if (matchedCount > 0) {
    return { match: 'partial', missingSpecialties };
  }
  if (
    hospitalCaps.has('stabilization_basic') &&
    !triageVector.bypassPrimaryClinic
  ) {
    return { match: 'stabilization_only', missingSpecialties };
  }
  return { match: 'mismatch', missingSpecialties };
}

/**
 * Lower-is-better effective-km clinical cost:
 * compositeScore = D_eff + P_cap + P_window + P_trust + P_tier - B_dpi - B_preAlert - B_area
 */
function scoreHospital(
  hospital: EmergencyHospital,
  distanceKm: number | null,
  isSelectedAreaMatch: boolean,
  location: GhcwrLocationInput,
  triageVector: ClinicalTriageVector,
  options: GHCWROptions,
): CapableHospitalResult {
  const caps = inferHospitalCapabilities(hospital);
  const vState = resolveVerificationState(hospital);
  const { match, missingSpecialties } = classifyCapabilityMatch(
    caps,
    triageVector,
  );

  // 1. Honest Distance Cost (D_eff)
  let dEff: number;
  if (distanceKm !== null) {
    const distanceMultiplier =
      triageVector.acuityTier === 'RESUSCITATION_IMMEDIATE' ? 2.0 : 1.0;
    dEff = distanceKm * distanceMultiplier;
  } else {
    dEff = 10.0;
  }

  // 2. Capability Match Penalty (P_cap)
  // Mismatch uses 100.0 km penalty so rural Ring-2 capable ERs (up to 2x radius)
  // outrank local clinics that lack life-saving definitive care.
  let pCap = 0;
  if (match === 'partial') {
    if (
      triageVector.category === 'neuro' &&
      triageVector.acuityTier === 'HYPERACUTE_SPECIALTY'
    ) {
      pCap =
        triageVector.lkwElapsedMin !== null && triageVector.lkwElapsedMin <= 270
          ? 10.0
          : 22.0;
    } else {
      pCap = 12.0;
    }
  } else if (match === 'stabilization_only') {
    if (triageVector.acuityTier === 'RESUSCITATION_IMMEDIATE') pCap = 6.0;
    else if (triageVector.acuityTier === 'HYPERACUTE_SPECIALTY') pCap = 14.0;
    else if (triageVector.acuityTier === 'URGENT_STABILIZATION') pCap = 10.0;
    else pCap = 0.0;
  } else if (match === 'mismatch') {
    pCap = 100.0;
  }

  // 3. Time-Window Alignment Bonus (P_window)
  let pWindow = 0;
  const inEvtWindow =
    triageVector.lkwElapsedMin === null || triageVector.lkwElapsedMin <= 1440;
  if (
    triageVector.category === 'neuro' &&
    triageVector.clinicalFlags.includes('LVO_SUSPECT') &&
    inEvtWindow &&
    caps.has('thrombectomy_24x7')
  ) {
    pWindow = -3.0;
  }

  // 4. Verification Trust Penalty (P_trust)
  const statePenaltyMap: Record<VerificationState, number> = {
    er_verified: 0.0,
    community_confirmed: 2.5,
    pending_review: 5.0,
    unverified: 6.0,
    flagged_stale: 500.0,
  };
  let pTrust = statePenaltyMap[vState];
  if (
    typeof hospital.hvTrustScore === 'number' &&
    Number.isFinite(hospital.hvTrustScore)
  ) {
    const clamped = Math.max(0, Math.min(100, hospital.hvTrustScore));
    pTrust += ((100 - clamped) / 100) * 4.0;
  }

  // 5. Facility Tier Penalty (P_tier — active only during hyperacute bypass)
  let pTier = 0;
  if (triageVector.bypassPrimaryClinic) {
    if (hospital.facilityTier === 'district_secondary') pTier = 2.0;
    else if (hospital.facilityTier === 'chc_phc_basic') pTier = 8.0;
  }

  // 6. Public DPI / PM-JAY Tie-Break Bonus (B_dpi — never overrides missing specialty)
  let bDpi = 0;
  const eligibleForDpiBonus =
    Boolean(options.preferPublicOrPmjay) &&
    vState !== 'flagged_stale' &&
    (match === 'full' ||
      match === 'partial' ||
      triageVector.acuityTier === 'OBSERVE_CONSERVATIVE');

  if (eligibleForDpiBonus) {
    if (hospital.govtFacility) bDpi += 2.5;
    if (hospital.pmjayEmpaneled) bDpi += 2.0;
    bDpi = Math.min(3.5, bDpi);
  }

  // 7. Pre-Alert & Area Bonuses
  const bPreAlert =
    hospital.preAlertSupported &&
    triageVector.severity === 'EMERGENCY_ESCALATE' &&
    vState !== 'flagged_stale' &&
    match !== 'mismatch'
      ? 1.0
      : 0.0;
  const bArea = distanceKm === null && isSelectedAreaMatch ? 4.0 : 0.0;

  const rawScore =
    dEff + pCap + pWindow + pTrust + pTier - bDpi - bPreAlert - bArea;
  const compositeScore = Math.round(rawScore * 100) / 100;

  // 8. Transfer-Trap Detection
  const isTransferTrapRisk =
    triageVector.bypassPrimaryClinic &&
    (match === 'mismatch' ||
      (match === 'partial' &&
        missingSpecialties.includes('thrombectomy_24x7')));

  // 9. Rationale Tags (strict enum order)
  const rationaleTags: HospitalRationaleTag[] = [];
  const reqSet = new Set(triageVector.requiredCapabilities);

  if (
    triageVector.category === 'neuro' &&
    reqSet.has('thrombectomy_24x7') &&
    caps.has('thrombectomy_24x7') &&
    inEvtWindow
  ) {
    rationaleTags.push('THROMBECTOMY_WINDOW_MATCH');
  }
  if (reqSet.has('stroke_center') && caps.has('stroke_center')) {
    rationaleTags.push('STROKE_CENTER_MATCH');
  }
  if (reqSet.has('cath_lab_24x7') && caps.has('cath_lab_24x7')) {
    rationaleTags.push('CATH_LAB_PRIORITY');
  }
  if (reqSet.has('respiratory_icu') && caps.has('respiratory_icu')) {
    rationaleTags.push('RESPIRATORY_ICU_MATCH');
  }
  if (reqSet.has('trauma_level_1') && caps.has('trauma_level_1')) {
    rationaleTags.push('TRAUMA_LEVEL_1_MATCH');
  }
  if (
    !triageVector.bypassPrimaryClinic &&
    caps.has('stabilization_basic') &&
    (triageVector.acuityTier === 'RESUSCITATION_IMMEDIATE' ||
      match === 'stabilization_only')
  ) {
    rationaleTags.push('NEAREST_STABILIZATION');
  }
  if (hospital.pmjayEmpaneled) rationaleTags.push('PMJAY_AVAILABLE');
  if (hospital.govtFacility) rationaleTags.push('GOVT_FREE_ER');

  // 10. Route Warning
  let routeWarning: string | undefined;
  if (vState === 'flagged_stale') {
    routeWarning =
      'Facility status flagged stale — call ER to confirm 24x7 readiness before moving.';
  } else if (isTransferTrapRisk) {
    const missingText = missingSpecialties
      .map((c) => CAPABILITY_LABELS[c])
      .join(' / ');
    routeWarning = `No ${missingText || 'required specialty'} — secondary transfer may be needed.`;
  } else if (vState === 'unverified') {
    routeWarning =
      'Unverified ER listing — call ahead to confirm specialist availability.';
  }

  return {
    ...hospital,
    distanceKm,
    mapsDirectionsUrl: buildMapsDirectionsUrl(hospital, location),
    telUri: buildTelUri(hospital),
    isSelectedAreaMatch,
    compositeScore,
    capabilityMatch: match,
    isTransferTrapRisk,
    rationaleTags,
    ...(routeWarning ? { routeWarning } : {}),
  };
}

function compareByScore(
  a: CapableHospitalResult,
  b: CapableHospitalResult,
): number {
  if (a.compositeScore !== b.compositeScore) {
    return a.compositeScore - b.compositeScore;
  }
  if (
    a.distanceKm !== null &&
    b.distanceKm !== null &&
    a.distanceKm !== b.distanceKm
  ) {
    return a.distanceKm - b.distanceKm;
  }
  if (a.distanceKm !== null && b.distanceKm === null) return -1;
  if (a.distanceKm === null && b.distanceKm !== null) return 1;
  return a.id.localeCompare(b.id);
}

function applyProgressiveRadiusFallback(
  scoredAll: CapableHospitalResult[],
  maxRadiusKm: number,
  bypassPrimaryClinic: boolean,
  stableSet: Set<string>,
): CapableHospitalResult[] {
  const within = (r: number) =>
    scoredAll.filter(
      (c) =>
        (c.distanceKm !== null && c.distanceKm <= r) || stableSet.has(c.id),
    );

  let cohort = within(maxRadiusKm);

  const hasCapableInRing1 = cohort.some(
    (c) =>
      resolveVerificationState(c) !== 'flagged_stale' &&
      (c.capabilityMatch === 'full' || c.capabilityMatch === 'partial'),
  );

  // Rural specialty reach-out: pull in nearest definitive ER inside 2x radius if Ring 1 only has basic clinics
  if (cohort.length === 0 || (bypassPrimaryClinic && !hasCapableInRing1)) {
    const ring2 = within(maxRadiusKm * 2);
    if (ring2.length > 0) cohort = ring2;
  }
  if (cohort.length === 0) {
    cohort = within(maxRadiusKm * 4);
  }
  if (cohort.length === 0) {
    // Absolute rural safety floor: never strand a caller with []
    cohort = [...scoredAll].sort(compareByScore).slice(0, 5);
  }
  return cohort;
}

/**
 * Algorithm #2 — Golden-Hour Capability-Window Router (GH-CWR).
 * Pure, deterministic offline capability-weighted hospital router honoring
 * Transfer-Trap Avoidance, PM-JAY/Govt DPI equity, HV-Trust, and anti-jitter order.
 */
export function evaluateGHCWR(
  hospitals: readonly EmergencyHospital[],
  location: GhcwrLocationInput,
  triageVector: ClinicalTriageVector,
  options: GHCWROptions = {},
): CapableHospitalResult[] {
  if (hospitals.length === 0) return [];

  const maxRadiusKm = options.maxRadiusKm ?? MAX_HOSPITAL_SEARCH_RADIUS_KM;
  const stableSet = new Set(options.stableOrder ?? []);
  const coords = getLocationCoords(location);

  const scoredAll = hospitals.map((hospital) => {
    const distanceKm = coords
      ? haversineKm(coords.lat, coords.lng, hospital.lat, hospital.lng)
      : null;
    const isAreaMatch = matchesSelectedArea(hospital, location);
    return scoreHospital(
      hospital,
      distanceKm,
      isAreaMatch,
      location,
      triageVector,
      options,
    );
  });

  // 1. Cohort selection with Rural Rescue-Safety Floor (never [] when hospitals.length > 0)
  let cohort: CapableHospitalResult[];
  if (location.mode === 'gps') {
    cohort = applyProgressiveRadiusFallback(
      scoredAll,
      maxRadiusKm,
      triageVector.bypassPrimaryClinic,
      stableSet,
    );
  } else if (
    location.mode === 'city' ||
    (location.mode === 'area' && location.cityId)
  ) {
    const cityMatches = scoredAll.filter(
      (c) => c.cityId === location.cityId || stableSet.has(c.id),
    );
    if (cityMatches.length > 0) {
      cohort = cityMatches;
    } else if (coords) {
      cohort = applyProgressiveRadiusFallback(
        scoredAll,
        maxRadiusKm,
        triageVector.bypassPrimaryClinic,
        stableSet,
      );
    } else {
      cohort = scoredAll;
    }
  } else if (location.mode === 'area' && coords) {
    cohort = applyProgressiveRadiusFallback(
      scoredAll,
      maxRadiusKm,
      triageVector.bypassPrimaryClinic,
      stableSet,
    );
  } else {
    cohort = scoredAll;
  }

  // 2. Closed / Stale Exclusion with Zero-Empty-List Floor
  const nonStale = cohort.filter(
    (c) => resolveVerificationState(c) !== 'flagged_stale',
  );
  const filtered =
    nonStale.length > 0
      ? cohort.filter(
          (c) =>
            resolveVerificationState(c) !== 'flagged_stale' ||
            stableSet.has(c.id),
        )
      : cohort;

  // 3. Anti-Jitter Order Preservation
  if (options.stableOrder && options.stableOrder.length > 0) {
    const stableIndex = new Map<string, number>();
    options.stableOrder.forEach((id, idx) => stableIndex.set(id, idx));

    return [...filtered].sort((a, b) => {
      const idxA = stableIndex.get(a.id);
      const idxB = stableIndex.get(b.id);
      if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
      if (idxA !== undefined) return -1;
      if (idxB !== undefined) return 1;
      return compareByScore(a, b);
    });
  }

  return [...filtered].sort(compareByScore);
}
