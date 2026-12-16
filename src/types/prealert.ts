import type { AcuityTier, EmergencyCategory } from './emergency';
import type { TimelineEvent } from './passport';

export type PreAlertStatus =
  | 'sending'
  | 'dispatched'
  | 'retracted_by_user'
  | 'acknowledged'
  | 'flagged_false'
  | 'queued_offline'
  | 'demo_simulated';

export interface PreAlertPayload {
  alertId: string;
  emergencyType: EmergencyCategory;
  acuityTier: AcuityTier;
  cityId: string;
  targetHospitalId?: string;
  targetHospitalName?: string;
  approxLat?: number;
  approxLng?: number;
  clinicalFlags: string[];
  erBriefingSummary: string;
  timelineEvents: TimelineEvent[];
  isTrainingDemo: boolean;
  createdAtIso: string;
}

export interface PreAlertRecord extends PreAlertPayload {
  referenceCode: string;
  status: PreAlertStatus;
  acknowledgedAtIso?: string;
  acknowledgedBay?: string;
  anomalyHoldVerify?: boolean;
}

export type TrustTier =
  'unverified' | 'otp_verified' | 'er_admin' | 'cooldown' | 'suspended';

export interface CallerSessionState {
  isOtpVerified: boolean;
  maskedPhone: string | null;
  trustTier: TrustTier;
  falseAlertStrikes: number;
  cooldownUntilIso: string | null;
}
