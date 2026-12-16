import type { HospitalCapability } from './emergency';
import type { StrokeHospital } from './stroke';

export type FacilityTier =
  'tertiary_comprehensive' | 'district_secondary' | 'chc_phc_basic';

export type VerificationState =
  | 'unverified'
  | 'community_confirmed'
  | 'er_verified'
  | 'flagged_stale'
  | 'pending_review';

export type TrustActorRole = 'official_registry' | 'er_admin' | 'otp_community';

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
  facilityTier?: FacilityTier;
  capabilityTags?: HospitalCapability[];
  pmjayEmpaneled?: boolean;
  govtFacility?: boolean;
  hfrId?: string;
  hvTrustScore?: number;
  verificationState?: VerificationState;
  lastVerifiedAtIso?: string;
  dataSource?: 'baseline' | 'abdm_hfr' | 'osm' | 'er_admin' | 'community';
  preAlertSupported?: boolean;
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
  actionType:
    | 'confirm_open'
    | 'report_phone_bad'
    | 'report_closed'
    | 'propose_pin_fix'
    | 'edit_capabilities';
  proposedPhone?: string;
  proposedLat?: number;
  proposedLng?: number;
  proposedCapabilities?: HospitalCapability[];
  notes?: string;
}
