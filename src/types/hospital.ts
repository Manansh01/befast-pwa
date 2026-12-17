import type { HospitalCapability } from './emergency';
import type { HospitalArea, StrokeHospital } from './stroke';

export type FacilityTier =
  'tertiary_comprehensive' | 'district_secondary' | 'chc_phc_basic';

export type VerificationState =
  | 'unverified'
  | 'community_confirmed'
  | 'er_verified'
  | 'flagged_stale'
  | 'pending_review';

export type TrustActorRole = 'official_registry' | 'er_admin' | 'otp_community';

export type HospitalVerificationActionType =
  | 'confirm_open'
  | 'report_phone_bad'
  | 'report_closed'
  | 'propose_pin_fix'
  | 'edit_capabilities';

export interface HospitalTrustBaseline {
  dataSource?: string;
  verificationState?: VerificationState;
  hvTrustScore?: number;
  lastVerifiedAtIso?: string | null;
  lat: number;
  lng: number;
  capabilityTags?: readonly HospitalCapability[];
}

export interface HospitalTrustReport {
  reportId: string;
  actorHash: string;
  actorRole: TrustActorRole;
  actorTrustTier:
    'unverified' | 'otp_verified' | 'er_admin' | 'cooldown' | 'suspended';
  actionType: HospitalVerificationActionType;
  createdAtIso: string;
  reporterLat?: number;
  reporterLng?: number;
  proposedPhone?: string;
  proposedLat?: number;
  proposedLng?: number;
  proposedCapabilities?: readonly HospitalCapability[];
}

export interface HospitalTrustInput {
  hospital: HospitalTrustBaseline;
  reports: readonly HospitalTrustReport[];
  nowIso: string;
}

export interface HospitalTrustResult {
  hvTrustScore: number;
  verificationState: VerificationState;
  approvedPhoneUpdate?: string;
  approvedPinUpdate?: { lat: number; lng: number };
  approvedCapabilitiesUpdate?: HospitalCapability[];
  requiresModerationQueue: boolean;
  auditReasons: string[];
}

export type CapabilityMatch =
  'full' | 'partial' | 'stabilization_only' | 'mismatch';

export type HospitalRationaleTag =
  | 'THROMBECTOMY_WINDOW_MATCH'
  | 'STROKE_CENTER_MATCH'
  | 'CATH_LAB_PRIORITY'
  | 'RESPIRATORY_ICU_MATCH'
  | 'TRAUMA_LEVEL_1_MATCH'
  | 'NEAREST_STABILIZATION'
  | 'PMJAY_AVAILABLE'
  | 'GOVT_FREE_ER';

export interface EmergencyHospital extends StrokeHospital {
  /** Optional alias when ingesting non-legacy seeds; gh-cwr reads emergencyPhone || phone */
  phone?: string;
  facilityTier?: FacilityTier;
  capabilityTags?: readonly HospitalCapability[];
  pmjayEmpaneled?: boolean;
  govtFacility?: boolean;
  hfrId?: string;
  hvTrustScore?: number;
  verificationState?: VerificationState;
  lastVerifiedAtIso?: string;
  dataSource?: 'baseline' | 'abdm_hfr' | 'osm' | 'er_admin' | 'community';
  preAlertSupported?: boolean;
}

/**
 * Separated cleanly from legacy LocationInput in hospitalRanker.ts.
 * Includes optional lat/lng on 'city' and 'area' so offline Haversine works
 * without importing locations.json inside gh-cwr.ts.
 */
export type GhcwrLocationInput =
  | {
      mode: 'gps';
      lat: number;
      lng: number;
      cityId?: string;
      area?: HospitalArea | string;
    }
  | {
      mode: 'city';
      cityId: string;
      lat?: number;
      lng?: number;
      area?: HospitalArea | string;
    }
  | {
      mode: 'area';
      cityId?: string;
      area: HospitalArea | string;
      lat?: number;
      lng?: number;
    }
  | { mode: 'none' };

export interface GHCWROptions {
  maxRadiusKm?: number;
  preferPublicOrPmjay?: boolean;
  stableOrder?: readonly string[];
}

/** Flat result contract matching legacy RankedHospital ergonomics. */
export interface CapableHospitalResult extends EmergencyHospital {
  distanceKm: number | null;
  mapsDirectionsUrl: string;
  telUri: string;
  isSelectedAreaMatch: boolean;
  compositeScore: number;
  capabilityMatch: CapabilityMatch;
  isTransferTrapRisk: boolean;
  rationaleTags: HospitalRationaleTag[];
  routeWarning?: string;
}

export interface HospitalSubmissionPayload {
  name: string;
  cityId: string;
  area: string;
  lat: number;
  lng: number;
  emergencyPhone: string;
  facilityTier: FacilityTier;
  govtFacility: boolean;
  pmjayEmpaneled: boolean;
  notes?: string;
}

export interface HospitalVerificationReport {
  hospitalId: string;
  actionType: HospitalVerificationActionType;
  proposedPhone?: string;
  proposedLat?: number;
  proposedLng?: number;
  proposedCapabilities?: HospitalCapability[];
  notes?: string;
}
