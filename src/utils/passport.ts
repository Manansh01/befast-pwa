import type { RankedHospital } from '../engine/hospitalRanker';
import type {
  BefastDomain,
  BloodThinnerStatus,
  Language,
  SemiPersistentPassportFields,
  StoredPassportV2,
} from '../types/stroke';

export const PASSPORT_STORAGE_KEY_V2 = 'befast.passport.v2';
export const LEGACY_PASSPORT_STORAGE_KEY_V1 = 'befast_stroke_passport_v1';

export const DEFAULT_SEMI_PERSISTENT_FIELDS: SemiPersistentPassportFields = {
  onBloodThinners: 'unknown',
  patientAge: '',
  emergencyContactPhone: '',
};

export interface PassportPayloadInput {
  positiveSigns: readonly BefastDomain[];
  unsureSigns: readonly BefastDomain[];
  lastKnownWell: string;
  lastKnownWellSelectedAt?: Date | null;
  onBloodThinners: BloodThinnerStatus;
  patientAge: string;
  emergencyContactPhone: string;
  semiPersistentConfirmed: boolean;
  nearestHospital?: RankedHospital | undefined;
}

export interface LoadedPassportState {
  fields: SemiPersistentPassportFields;
  savedAtIso: string | null;
  hasSavedValues: boolean;
}

const LOCALE_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

const MAX_AGE = 120;
const MIN_PHONE_DIGITS = 7;
const MAX_PHONE_DIGITS = 15;

/**
 * Strips ASCII control characters (including CR/LF/TAB) and caps length
 * so manipulated inputs cannot inject extra lines or forged fields.
 */
export function stripControlChars(value: string, maxLength: number): string {
  let noControls = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    noControls += code <= 0x1f || code === 0x7f ? ' ' : (value[i] ?? '');
  }
  const cleaned = noControls.replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, maxLength);
}

/**
 * Sanitizes a phone number to an optional leading '+' followed by 7–15 digits.
 * Returns '' if invalid or potentially injected.
 */
export function sanitizePhoneNumber(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  const hasPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/[^\d]/g, '');
  if (
    digitsOnly.length < MIN_PHONE_DIGITS ||
    digitsOnly.length > MAX_PHONE_DIGITS
  ) {
    return '';
  }
  return hasPlus ? `+${digitsOnly}` : digitsOnly;
}

/**
 * Validates patient age as an integer between 0 and 120.
 */
export function sanitizeAge(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (!/^\d{1,3}$/.test(trimmed)) {
    return '';
  }
  const numeric = Number.parseInt(trimmed, 10);
  if (Number.isNaN(numeric) || numeric < 0 || numeric > MAX_AGE) {
    return '';
  }
  return String(numeric);
}

function sanitizeIsoTimestamp(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 40 ||
    !/^\d{4}-\d{2}-\d{2}T/.test(trimmed) ||
    Number.isNaN(Date.parse(trimmed))
  ) {
    return null;
  }
  return trimmed;
}

function sanitizeBloodThinnerStatus(value: unknown): BloodThinnerStatus {
  if (value === 'yes' || value === 'no' || value === 'unknown') {
    return value;
  }
  return 'unknown';
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeSemiPersistentFields(
  raw: Record<string, unknown>,
): SemiPersistentPassportFields {
  return {
    onBloodThinners: sanitizeBloodThinnerStatus(raw.onBloodThinners),
    patientAge: sanitizeAge(raw.patientAge),
    emergencyContactPhone: sanitizePhoneNumber(raw.emergencyContactPhone),
  };
}

export function buildSafeTelUri(phone: string): string {
  const safe = sanitizePhoneNumber(phone);
  return safe ? `tel:${safe}` : 'tel:108';
}

export function buildSafeWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildSafeSmsUrl(text: string, phone?: string): string {
  const safePhone = phone ? sanitizePhoneNumber(phone) : '';
  return `sms:${safePhone}?body=${encodeURIComponent(text)}`;
}

export function buildSafeMapsUrl(lat: number, lng: number): string {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return 'https://www.google.com/maps';
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(String(lat))},${encodeURIComponent(String(lng))}`;
}

export function hasAnySemiPersistentValue(
  fields: SemiPersistentPassportFields,
): boolean {
  return (
    fields.onBloodThinners === 'yes' ||
    fields.onBloodThinners === 'no' ||
    sanitizeAge(fields.patientAge).length > 0 ||
    sanitizePhoneNumber(fields.emergencyContactPhone).length > 0
  );
}

function resolveStorage(explicitStorage?: Storage): Storage | null {
  if (explicitStorage) {
    return explicitStorage;
  }
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function formatTimeHHmm(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }
}

function formatRecordedAt(now: Date): string {
  const iso = now.toISOString();
  try {
    const human = new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZoneName: 'short',
    }).format(now);
    return `${human} (${iso})`;
  } catch {
    return iso;
  }
}

/**
 * Pure payload formatter shared by QR, WhatsApp, and SMS channels.
 * Strips control characters, enforces length caps, and marks unset or
 * unconfirmed fields as "not provided".
 */
export function buildPassportPayload(
  input: PassportPayloadInput,
  now: Date,
): string {
  const positiveText =
    input.positiveSigns.length > 0 ? input.positiveSigns.join(', ') : 'none';
  const unsureText =
    input.unsureSigns.length > 0 ? input.unsureSigns.join(', ') : 'none';

  const safeLkw = stripControlChars(input.lastKnownWell, 80);
  let lkwLine = 'Last known well: not provided';
  if (safeLkw.length > 0) {
    const selectedAt = input.lastKnownWellSelectedAt;
    if (selectedAt instanceof Date && !Number.isNaN(selectedAt.getTime())) {
      lkwLine = `Last known well: ${safeLkw} (selected at ${formatTimeHHmm(selectedAt)})`;
    } else {
      lkwLine = `Last known well: ${safeLkw}`;
    }
  }

  const bloodThinnersValue =
    input.semiPersistentConfirmed &&
    (input.onBloodThinners === 'yes' || input.onBloodThinners === 'no')
      ? input.onBloodThinners
      : 'not provided';

  const safeAge = sanitizeAge(input.patientAge);
  const ageValue =
    input.semiPersistentConfirmed && safeAge.length > 0
      ? safeAge
      : 'not provided';

  const safePhone = sanitizePhoneNumber(input.emergencyContactPhone);
  const contactValue =
    input.semiPersistentConfirmed && safePhone.length > 0
      ? safePhone
      : 'not provided';

  const lines = [
    'BE-FAST STROKE EMERGENCY PASSPORT',
    `Positive signs: ${positiveText}`,
    `Unsure signs: ${unsureText}`,
    lkwLine,
    `Blood thinners: ${bloodThinnersValue}`,
    `Patient age: ${ageValue}`,
    `Emergency contact: ${contactValue}`,
    `Recorded at: ${formatRecordedAt(now)}`,
  ];

  if (input.nearestHospital) {
    const safeHospitalName = stripControlChars(input.nearestHospital.name, 120);
    const safeErPhone =
      sanitizePhoneNumber(input.nearestHospital.emergencyPhone) || '108';
    const safeMapsUrl = buildSafeMapsUrl(
      input.nearestHospital.lat,
      input.nearestHospital.lng,
    );
    const distPart =
      input.nearestHospital.distanceKm !== null
        ? ` (${input.nearestHospital.distanceKm} km)`
        : '';
    lines.push(
      `Nearest stroke hospital: ${safeHospitalName}${distPart} | ER: ${safeErPhone}`,
      `Directions: ${safeMapsUrl}`,
    );
  }

  return lines.join('\n');
}

export function formatSavedAtLocale(
  savedAtIso: string,
  language: Language,
): string {
  const parsed = new Date(savedAtIso);
  if (Number.isNaN(parsed.getTime())) {
    return savedAtIso;
  }
  try {
    return new Intl.DateTimeFormat(LOCALE_MAP[language], {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  } catch {
    return savedAtIso;
  }
}

/**
 * Loads semi-persistent passport fields from v2 storage with strict schema
 * validation, or migrates legacy v1 data. Tampered/corrupt data is discarded.
 */
export function loadSemiPersistentPassport(
  explicitStorage?: Storage,
): LoadedPassportState {
  const empty: LoadedPassportState = {
    fields: { ...DEFAULT_SEMI_PERSISTENT_FIELDS },
    savedAtIso: null,
    hasSavedValues: false,
  };

  const storage = resolveStorage(explicitStorage);
  if (!storage) {
    return empty;
  }

  try {
    const rawV2 = storage.getItem(PASSPORT_STORAGE_KEY_V2);
    if (rawV2) {
      const parsed: unknown = JSON.parse(rawV2);
      if (!isPlainRecord(parsed)) {
        storage.removeItem(PASSPORT_STORAGE_KEY_V2);
        return empty;
      }
      const fields = sanitizeSemiPersistentFields(parsed);
      const savedAtIso = sanitizeIsoTimestamp(parsed.savedAtIso);

      if (hasAnySemiPersistentValue(fields)) {
        return { fields, savedAtIso, hasSavedValues: true };
      }
      storage.removeItem(PASSPORT_STORAGE_KEY_V2);
      return empty;
    }
  } catch {
    try {
      storage.removeItem(PASSPORT_STORAGE_KEY_V2);
    } catch {
      // Ignore storage cleanup failures.
    }
    return empty;
  }

  try {
    const rawV1 = storage.getItem(LEGACY_PASSPORT_STORAGE_KEY_V1);
    if (!rawV1) {
      return empty;
    }

    const parsedV1: unknown = JSON.parse(rawV1);
    try {
      storage.removeItem(LEGACY_PASSPORT_STORAGE_KEY_V1);
    } catch {
      // Ignore cleanup failures.
    }

    if (!isPlainRecord(parsedV1)) {
      return empty;
    }

    const migratedFields = sanitizeSemiPersistentFields(parsedV1);
    if (hasAnySemiPersistentValue(migratedFields)) {
      const migratedV2: StoredPassportV2 = {
        ...migratedFields,
        savedAtIso: null,
      };
      try {
        storage.setItem(PASSPORT_STORAGE_KEY_V2, JSON.stringify(migratedV2));
      } catch {
        // Ignore write failures in private mode or quota exceeded.
      }
      return {
        fields: migratedFields,
        savedAtIso: null,
        hasSavedValues: true,
      };
    }

    return empty;
  } catch {
    try {
      storage.removeItem(LEGACY_PASSPORT_STORAGE_KEY_V1);
    } catch {
      // Ignore cleanup failures.
    }
    return empty;
  }
}

export function saveSemiPersistentPassport(
  fields: SemiPersistentPassportFields,
  now: Date,
  explicitStorage?: Storage,
): string | null {
  const storage = resolveStorage(explicitStorage);
  if (!storage) {
    return null;
  }

  try {
    const sanitized: SemiPersistentPassportFields = {
      onBloodThinners: sanitizeBloodThinnerStatus(fields.onBloodThinners),
      patientAge: sanitizeAge(fields.patientAge),
      emergencyContactPhone: sanitizePhoneNumber(fields.emergencyContactPhone),
    };

    if (!hasAnySemiPersistentValue(sanitized)) {
      storage.removeItem(PASSPORT_STORAGE_KEY_V2);
      return null;
    }
    const savedAtIso = now.toISOString();
    const record: StoredPassportV2 = {
      ...sanitized,
      savedAtIso,
    };
    storage.setItem(PASSPORT_STORAGE_KEY_V2, JSON.stringify(record));
    return savedAtIso;
  } catch {
    return null;
  }
}

export function clearSemiPersistentPassport(explicitStorage?: Storage): void {
  const storage = resolveStorage(explicitStorage);
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(PASSPORT_STORAGE_KEY_V2);
  } catch {
    // Ignore storage failures silently.
  }

  try {
    storage.removeItem(LEGACY_PASSPORT_STORAGE_KEY_V1);
  } catch {
    // Ignore storage failures silently.
  }
}
