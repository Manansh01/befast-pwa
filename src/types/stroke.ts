export type Language = 'en' | 'hi' | 'mr';

export type BefastDomain = 'balance' | 'eyes' | 'face' | 'arm' | 'speech';

export type BefastAnswer = 'no' | 'yes' | 'unsure' | 'unanswered';

export type BefastResponses = Record<BefastDomain, BefastAnswer>;

export interface HospitalArea {
  key: string;
  en: string;
  hi: string;
  mr: string;
}

export interface StrokeHospital {
  id: string;
  name: string;
  name_hi?: string;
  name_mr?: string;
  area: string;
  area_hi?: string;
  area_mr?: string;
  areas?: HospitalArea[];
  lat: number;
  lng: number;
  emergencyPhone: string;
  strokeTier: 'comprehensive' | 'primary';
  capabilities: string;
  verified: boolean;
  cityId?: string;
  stateCode?: string;
  districtCode?: string;
}

export type BloodThinnerStatus = 'yes' | 'no' | 'unknown';

export interface SemiPersistentPassportFields {
  onBloodThinners: BloodThinnerStatus;
  patientAge: string;
  emergencyContactPhone: string;
}

export interface StoredPassportV2 extends SemiPersistentPassportFields {
  savedAtIso: string | null;
}

export interface StrokePassport {
  positiveSigns: BefastDomain[];
  unsureSigns: BefastDomain[];
  lastKnownWell: string;
  onBloodThinners: BloodThinnerStatus;
  patientAge: string;
  emergencyContactPhone: string;
  createdAtIso: string;
}
