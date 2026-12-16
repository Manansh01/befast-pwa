import { PASSPORT_LIMITS, STORAGE_KEYS } from '../constants/app';
import type { BloodGroup, MedicalProfile } from '../types/passport';
import type { CallerSessionState } from '../types/prealert';
import type { BloodThinnerStatus } from '../types/stroke';
import {
  sanitizeAge,
  sanitizePhoneNumber,
  stripControlChars,
} from './passport';
import {
  readStorageBooleanFlag,
  readStorageItem,
  removeStorageItem,
  writeStorageBooleanFlag,
  writeStorageItem,
} from './storage';

const VALID_BLOOD_GROUPS: readonly BloodGroup[] = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
  'unknown',
];

export const DEFAULT_MEDICAL_PROFILE: MedicalProfile = {
  fullName: '',
  patientAge: '',
  bloodGroup: 'unknown',
  allergies: '',
  chronicConditions: '',
  medications: '',
  onBloodThinners: 'unknown',
  abhaId: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  updatedAtIso: null,
};

export const DEFAULT_CALLER_SESSION: CallerSessionState = {
  isOtpVerified: false,
  maskedPhone: null,
  trustTier: 'unverified',
  falseAlertStrikes: 0,
  cooldownUntilIso: null,
};

function sanitizeBloodGroup(value: unknown): BloodGroup {
  if (
    typeof value === 'string' &&
    VALID_BLOOD_GROUPS.includes(value as BloodGroup)
  ) {
    return value as BloodGroup;
  }
  return 'unknown';
}

function sanitizeThinners(value: unknown): BloodThinnerStatus {
  if (value === 'yes' || value === 'no' || value === 'unknown') {
    return value;
  }
  return 'unknown';
}

export function sanitizeAbhaId(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 14);
  if (digits.length === 0) {
    return '';
  }
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 6) {
    return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  }
  if (digits.length <= 10) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}-${digits.slice(10, 14)}`;
}

export function sanitizeMedicalProfile(
  raw: Partial<MedicalProfile>,
): MedicalProfile {
  return {
    fullName: stripControlChars(
      raw.fullName ?? '',
      PASSPORT_LIMITS.maxShortFieldChars,
    ),
    patientAge: sanitizeAge(raw.patientAge ?? ''),
    bloodGroup: sanitizeBloodGroup(raw.bloodGroup),
    allergies: stripControlChars(
      raw.allergies ?? '',
      PASSPORT_LIMITS.maxHospitalNameChars,
    ),
    chronicConditions: stripControlChars(
      raw.chronicConditions ?? '',
      PASSPORT_LIMITS.maxHospitalNameChars,
    ),
    medications: stripControlChars(
      raw.medications ?? '',
      PASSPORT_LIMITS.maxHospitalNameChars,
    ),
    onBloodThinners: sanitizeThinners(raw.onBloodThinners),
    abhaId: sanitizeAbhaId(raw.abhaId ?? ''),
    emergencyContactName: stripControlChars(
      raw.emergencyContactName ?? '',
      PASSPORT_LIMITS.maxShortFieldChars,
    ),
    emergencyContactPhone: sanitizePhoneNumber(raw.emergencyContactPhone ?? ''),
    updatedAtIso:
      typeof raw.updatedAtIso === 'string' && raw.updatedAtIso.length <= 40
        ? raw.updatedAtIso
        : null,
  };
}

export function loadMedicalProfile(): MedicalProfile {
  const raw = readStorageItem(STORAGE_KEYS.medicalProfile);
  if (!raw) {
    return { ...DEFAULT_MEDICAL_PROFILE };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_MEDICAL_PROFILE };
    }
    return sanitizeMedicalProfile(parsed as Partial<MedicalProfile>);
  } catch {
    return { ...DEFAULT_MEDICAL_PROFILE };
  }
}

export function saveMedicalProfile(profile: MedicalProfile): MedicalProfile {
  const sanitized = sanitizeMedicalProfile({
    ...profile,
    updatedAtIso: new Date().toISOString(),
  });
  writeStorageItem(STORAGE_KEYS.medicalProfile, JSON.stringify(sanitized));
  return sanitized;
}

export function loadCallerSession(): CallerSessionState {
  const raw = readStorageItem(STORAGE_KEYS.otpDemoSession);
  if (!raw) {
    return { ...DEFAULT_CALLER_SESSION };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_CALLER_SESSION };
    }
    const obj = parsed as Partial<CallerSessionState>;
    return {
      isOtpVerified: obj.isOtpVerified === true,
      maskedPhone:
        typeof obj.maskedPhone === 'string' && obj.maskedPhone.length <= 20
          ? stripControlChars(obj.maskedPhone, 20)
          : null,
      trustTier:
        obj.trustTier === 'otp_verified' ||
        obj.trustTier === 'er_admin' ||
        obj.trustTier === 'cooldown' ||
        obj.trustTier === 'suspended'
          ? obj.trustTier
          : 'unverified',
      falseAlertStrikes:
        typeof obj.falseAlertStrikes === 'number' && obj.falseAlertStrikes >= 0
          ? obj.falseAlertStrikes
          : 0,
      cooldownUntilIso:
        typeof obj.cooldownUntilIso === 'string' ? obj.cooldownUntilIso : null,
    };
  } catch {
    return { ...DEFAULT_CALLER_SESSION };
  }
}

export function saveCallerSession(session: CallerSessionState): void {
  writeStorageItem(STORAGE_KEYS.otpDemoSession, JSON.stringify(session));
}

export function clearCallerSession(): void {
  removeStorageItem(STORAGE_KEYS.otpDemoSession);
}

export function maskIndianPhone(phone10Digits: string): string {
  const digits = phone10Digits.replace(/\D/g, '').slice(-10);
  if (digits.length < 4) {
    return '+91 ••••';
  }
  return `+91 ••••••${digits.slice(-4)}`;
}

export function hasAcceptedPrivacyNotice(): boolean {
  return readStorageBooleanFlag(STORAGE_KEYS.privacyAccepted);
}

export function acceptPrivacyNotice(): void {
  writeStorageBooleanFlag(STORAGE_KEYS.privacyAccepted);
}

export function readTrainingDemoMode(): boolean {
  return readStorageBooleanFlag(STORAGE_KEYS.trainingDemoMode);
}

export function writeTrainingDemoMode(enabled: boolean): void {
  writeStorageItem(STORAGE_KEYS.trainingDemoMode, enabled ? 'true' : 'false');
}

export function readVoiceCoachDefault(): boolean {
  return readStorageBooleanFlag(STORAGE_KEYS.voiceCoachDefault);
}

export function writeVoiceCoachDefault(enabled: boolean): void {
  writeStorageItem(STORAGE_KEYS.voiceCoachDefault, enabled ? 'true' : 'false');
}

export function buildDeviceDataExport(): string {
  return JSON.stringify(
    {
      exportedAtIso: new Date().toISOString(),
      app: 'Prana 108',
      medicalProfile: loadMedicalProfile(),
      callerSession: loadCallerSession(),
      preferences: {
        language: readStorageItem(STORAGE_KEYS.language) ?? 'en',
        theme: readStorageItem(STORAGE_KEYS.theme) ?? 'light',
        haptics: readStorageItem(STORAGE_KEYS.haptics) ?? 'on',
        reduceMotion: readStorageItem(STORAGE_KEYS.reduceMotion) ?? 'false',
        voiceCoachDefault: readVoiceCoachDefault(),
        trainingDemoMode: readTrainingDemoMode(),
      },
    },
    null,
    2,
  );
}

export function wipeAllLocalUserData(): void {
  const keysToDelete = [
    STORAGE_KEYS.medicalProfile,
    STORAGE_KEYS.otpDemoSession,
    STORAGE_KEYS.passportV2,
    STORAGE_KEYS.passportLegacyV1,
    STORAGE_KEYS.lastCity,
    STORAGE_KEYS.privacyAccepted,
    STORAGE_KEYS.trainingDemoMode,
    STORAGE_KEYS.voiceCoachDefault,
  ];
  for (const key of keysToDelete) {
    removeStorageItem(key);
  }
}
