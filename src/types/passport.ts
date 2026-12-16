import type { EmergencyCategory } from './emergency';
import type { BloodThinnerStatus } from './stroke';

export type BloodGroup =
  'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'unknown';

export interface MedicalProfile {
  fullName: string;
  patientAge: string;
  bloodGroup: BloodGroup;
  allergies: string;
  chronicConditions: string;
  medications: string;
  onBloodThinners: BloodThinnerStatus;
  abhaId: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  updatedAtIso: string | null;
}

export type TimelineEventType =
  | 'symptom_onset'
  | 'lkw_marked'
  | 'hold_3s_triggered'
  | 'cpr_started'
  | 'tourniquet_applied'
  | 'call_108_tapped'
  | 'pre_alert_sent'
  | 'er_acknowledged';

export interface TimelineEvent {
  id: string;
  type: TimelineEventType;
  label: string;
  timestampIso: string;
}

export interface AbdmQrPayload {
  v: 2;
  cat: EmergencyCategory;
  flags: string[];
  onsetIso: string | null;
  tqIso: string | null;
  cprIso: string | null;
  bg: BloodGroup;
  thinners: BloodThinnerStatus;
  age: string;
  allergies: string;
  abha: string;
  ice: string;
  hosp?: string;
  sig?: string;
}
