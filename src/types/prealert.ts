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

export type PreAlertSecurityDecision =
  | 'ALLOW_FAST_DISPATCH'
  | 'ANOMALY_HOLD_VERIFY'
  | 'REQUIRE_OTP'
  | 'BLOCK_COOLDOWN'
  | 'DEMO_SIMULATED';

export type ErFalseAlertFeedback =
  | 'CONFIRMED_EMERGENCY'
  | 'GENUINE_MISTAKE_NON_URGENT'
  | 'MALICIOUS_FALSE_ALARM';

export interface PreAlertSecurityInput {
  caller: CallerSessionState;
  targetHospitalId: string;
  hospitalLat: number;
  hospitalLng: number;
  callerLat?: number;
  callerLng?: number;
  recentCallerAlerts15Min: number;
  distinctAccountsTargetingHospital2Min: number;
  totalAlertsTargetingHospital2Min: number;
  isTrainingDemo: boolean;
  nowIso: string;
  /** Optional ER feedback when evaluating post-alert false-alarm strike escalation */
  erFeedbackOutcome?: ErFalseAlertFeedback;
}

export interface PreAlertSecurityResult {
  decision: PreAlertSecurityDecision;
  anomalyHoldVerify: boolean;
  updatedStrikeCount: number;
  cooldownApplied: boolean;
  cooldownUntilIso?: string | null;
  updatedTrustTier?: TrustTier;
  bypassTel108Gate: true;
  reasons: string[];
}
