import {
  AMBULANCE_TEL_URI,
  PASSPORT_LIMITS,
  STORAGE_KEYS,
} from '../constants/app';
import type { RankedHospital } from '../engine/hospitalRanker';
import type {
  BefastDomain,
  BloodThinnerStatus,
  Language,
  SemiPersistentPassportFields,
  StoredPassportV2,
} from '../types/stroke';

export const PASSPORT_STORAGE_KEY_V2 = STORAGE_KEYS.passportV2;
export const LEGACY_PASSPORT_STORAGE_KEY_V1 = STORAGE_KEYS.passportLegacyV1;

/** Blank initial values for reload-gated semi-persistent intake fields. */
export const DEFAULT_SEMI_PERSISTENT_FIELDS: SemiPersistentPassportFields = {
  onBloodThinners: 'unknown',
  patientAge: '',
  emergencyContactPhone: '',
};

interface PassportPayloadInput {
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

interface LoadedPassportState {
  fields: SemiPersistentPassportFields;
  savedAtIso: string | null;
  hasSavedValues: boolean;
}

const LOCALE_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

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
    digitsOnly.length < PASSPORT_LIMITS.minPhoneDigits ||
    digitsOnly.length > PASSPORT_LIMITS.maxPhoneDigits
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
  if (
    Number.isNaN(numeric) ||
    numeric < PASSPORT_LIMITS.minAgeYears ||
    numeric > PASSPORT_LIMITS.maxAgeYears
  ) {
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

/** Builds a safe tel: URI, falling back to canonical 108 on invalid numbers. */
export function buildSafeTelUri(phone: string): string {
  const safe = sanitizePhoneNumber(phone);
  return safe ? `tel:${safe}` : AMBULANCE_TEL_URI;
}

/** Builds an encoded WhatsApp universal share link for ER intake summaries. */
export function buildSafeWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Builds a sanitized SMS URI targeting an optional sanitized contact phone. */
export function buildSafeSmsUrl(text: string, phone?: string): string {
  const safePhone = phone ? sanitizePhoneNumber(phone) : '';
  return `sms:${safePhone}?body=${encodeURIComponent(text)}`;
}

/** Builds a bounded Google Maps directions universal URL with zero SDK dependency. */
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

function hasAnySemiPersistentValue(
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
    // Restricted browsing modes may block storage getters; fail silently.
    return null;
  }
  return null;
}

function safeRemoveKey(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage cleanup failures in restricted contexts.
  }
}

function formatTimeHHmm(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    // Fallback if Intl timeZone/locale formatting throws in older engines.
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
    // ISO timestamp alone remains unambiguous when Intl formatting fails.
    return iso;
  }
}

function formatLastKnownWellLine(
  lastKnownWell: string,
  selectedAt?: Date | null,
): string {
  const safeLkw = stripControlChars(
    lastKnownWell,
    PASSPORT_LIMITS.maxShortFieldChars,
  );
  if (safeLkw.length === 0) {
    return 'Last known well: not provided';
  }
  if (selectedAt instanceof Date && !Number.isNaN(selectedAt.getTime())) {
    return `Last known well: ${safeLkw} (selected at ${formatTimeHHmm(selectedAt)})`;
  }
  return `Last known well: ${safeLkw}`;
}

function formatHospitalLines(hospital: RankedHospital): [string, string] {
  const safeHospitalName = stripControlChars(
    hospital.name,
    PASSPORT_LIMITS.maxHospitalNameChars,
  );
  const safeErPhone = sanitizePhoneNumber(hospital.emergencyPhone) || '108';
  const safeMapsUrl = buildSafeMapsUrl(hospital.lat, hospital.lng);
  const distPart =
    hospital.distanceKm !== null ? ` (${hospital.distanceKm} km)` : '';
  return [
    `Nearest stroke hospital: ${safeHospitalName}${distPart} | ER: ${safeErPhone}`,
    `Directions: ${safeMapsUrl}`,
  ];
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
    formatLastKnownWellLine(input.lastKnownWell, input.lastKnownWellSelectedAt),
    `Blood thinners: ${bloodThinnersValue}`,
    `Patient age: ${ageValue}`,
    `Emergency contact: ${contactValue}`,
    `Recorded at: ${formatRecordedAt(now)}`,
  ];

  if (input.nearestHospital) {
    lines.push(...formatHospitalLines(input.nearestHospital));
  }

  return lines.join('\n');
}

/** Formats a saved ISO timestamp in the user's active UI locale for banner clarity. */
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
    // Fall back to ISO date string if Intl throws.
    return savedAtIso;
  }
}

function createEmptyPassportState(): LoadedPassportState {
  return {
    fields: { ...DEFAULT_SEMI_PERSISTENT_FIELDS },
    savedAtIso: null,
    hasSavedValues: false,
  };
}

function tryLoadV2Passport(storage: Storage): LoadedPassportState | null {
  try {
    const rawV2 = storage.getItem(PASSPORT_STORAGE_KEY_V2);
    if (!rawV2) {
      return null;
    }
    const parsed: unknown = JSON.parse(rawV2);
    if (!isPlainRecord(parsed)) {
      safeRemoveKey(storage, PASSPORT_STORAGE_KEY_V2);
      return createEmptyPassportState();
    }
    const fields = sanitizeSemiPersistentFields(parsed);
    const savedAtIso = sanitizeIsoTimestamp(parsed.savedAtIso);

    if (hasAnySemiPersistentValue(fields)) {
      return { fields, savedAtIso, hasSavedValues: true };
    }
    safeRemoveKey(storage, PASSPORT_STORAGE_KEY_V2);
    return createEmptyPassportState();
  } catch {
    // Corrupt JSON in v2 key; discard safely rather than crashing intake UI.
    safeRemoveKey(storage, PASSPORT_STORAGE_KEY_V2);
    return createEmptyPassportState();
  }
}

function tryMigrateV1Passport(storage: Storage): LoadedPassportState {
  try {
    const rawV1 = storage.getItem(LEGACY_PASSPORT_STORAGE_KEY_V1);
    if (!rawV1) {
      return createEmptyPassportState();
    }
    const parsedV1: unknown = JSON.parse(rawV1);
    safeRemoveKey(storage, LEGACY_PASSPORT_STORAGE_KEY_V1);

    if (!isPlainRecord(parsedV1)) {
      return createEmptyPassportState();
    }

    const migratedFields = sanitizeSemiPersistentFields(parsedV1);
    if (!hasAnySemiPersistentValue(migratedFields)) {
      return createEmptyPassportState();
    }

    const migratedV2: StoredPassportV2 = {
      ...migratedFields,
      savedAtIso: null,
    };
    try {
      storage.setItem(PASSPORT_STORAGE_KEY_V2, JSON.stringify(migratedV2));
    } catch {
      // Write failure in quota-restricted mode still preserves in-memory migration.
    }
    return { fields: migratedFields, savedAtIso: null, hasSavedValues: true };
  } catch {
    // Corrupt v1 JSON; drop legacy key cleanly.
    safeRemoveKey(storage, LEGACY_PASSPORT_STORAGE_KEY_V1);
    return createEmptyPassportState();
  }
}

/**
 * Loads semi-persistent passport fields from v2 storage with strict schema
 * validation, or migrates legacy v1 data. Tampered/corrupt data is discarded.
 */
export function loadSemiPersistentPassport(
  explicitStorage?: Storage,
): LoadedPassportState {
  const storage = resolveStorage(explicitStorage);
  if (!storage) {
    return createEmptyPassportState();
  }
  return tryLoadV2Passport(storage) ?? tryMigrateV1Passport(storage);
}

/** Sanitizes and persists semi-persistent fields under v2 storage, returning saved ISO time. */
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
      safeRemoveKey(storage, PASSPORT_STORAGE_KEY_V2);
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
    // Quota or private-browsing write restriction; return null cleanly.
    return null;
  }
}

/** Removes both v2 and legacy v1 Passport keys from localStorage cleanly. */
export function clearSemiPersistentPassport(explicitStorage?: Storage): void {
  const storage = resolveStorage(explicitStorage);
  if (!storage) {
    return;
  }
  safeRemoveKey(storage, PASSPORT_STORAGE_KEY_V2);
  safeRemoveKey(storage, LEGACY_PASSPORT_STORAGE_KEY_V1);
}
