import { describe, expect, it } from 'vitest';
import { PUNE_HOSPITALS } from '../data/hospitals';
import { rankHospitals } from '../engine/hospitalRanker';
import {
  buildPassportPayload,
  buildSafeMapsUrl,
  clearSemiPersistentPassport,
  formatSavedAtLocale,
  LEGACY_PASSPORT_STORAGE_KEY_V1,
  loadSemiPersistentPassport,
  PASSPORT_STORAGE_KEY_V2,
  sanitizeAge,
  sanitizePhoneNumber,
  saveSemiPersistentPassport,
} from './passport';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('passport.ts pure payload & v2 storage migration', () => {
  it('derives Recorded at with local readable time+tz and ISO string from injected now', () => {
    const now = new Date('2026-12-06T09:15:00.000Z');
    const payload = buildPassportPayload(
      {
        positiveSigns: ['balance'],
        unsureSigns: ['speech'],
        lastKnownWell: '',
        onBloodThinners: 'unknown',
        patientAge: '',
        emergencyContactPhone: '',
        semiPersistentConfirmed: true,
      },
      now,
    );

    expect(payload).toContain('Last known well: not provided');
    expect(payload).toContain('Blood thinners: not provided');
    expect(payload).toContain('Patient age: not provided');
    expect(payload).toContain('Emergency contact: not provided');
    expect(payload).toContain(`(${now.toISOString()})`);
    expect(payload).toMatch(/Recorded at: .+\(2026-12-06T09:15:00\.000Z\)/);
  });

  it('includes relative LKW and selection time when selected in component state', () => {
    const now = new Date('2026-12-06T09:20:00.000Z');
    const selectedAt = new Date(2026, 11, 6, 14, 32, 0);
    const payload = buildPassportPayload(
      {
        positiveSigns: ['face'],
        unsureSigns: [],
        lastKnownWell: '30 mins – 3 hours',
        lastKnownWellSelectedAt: selectedAt,
        onBloodThinners: 'yes',
        patientAge: '68',
        emergencyContactPhone: '+919822000000',
        semiPersistentConfirmed: true,
      },
      now,
    );

    expect(payload).toContain(
      'Last known well: 30 mins – 3 hours (selected at 14:32)',
    );
    expect(payload).toContain('Blood thinners: yes');
    expect(payload).toContain('Patient age: 68');
    expect(payload).toContain('Emergency contact: +919822000000');
  });

  it('excludes unconfirmed semi-persistent values and preserves nearest hospital lines', () => {
    const now = new Date('2026-12-06T09:25:00.000Z');
    const nearest = rankHospitals(PUNE_HOSPITALS, {
      mode: 'gps',
      lat: 18.5334,
      lng: 73.8772,
    })[0];

    const payload = buildPassportPayload(
      {
        positiveSigns: ['arm'],
        unsureSigns: [],
        lastKnownWell: '',
        onBloodThinners: 'yes',
        patientAge: '72',
        emergencyContactPhone: '9876543210',
        semiPersistentConfirmed: false,
        nearestHospital: nearest,
      },
      now,
    );

    expect(payload).toContain('Blood thinners: not provided');
    expect(payload).toContain('Patient age: not provided');
    expect(payload).toContain('Emergency contact: not provided');
    expect(payload).not.toContain('Patient age: 72');
    expect(payload).not.toContain('9876543210');
    expect(payload).toContain(
      'Nearest stroke hospital: Ruby Hall Clinic, Sassoon Road',
    );
    expect(payload).toContain(
      'Directions: https://www.google.com/maps/dir/?api=1&destination=',
    );
  });

  it('migrates v1 storage to v2, drops LKW/createdAtIso, sets savedAtIso=null, and deletes v1', () => {
    const storage = createMemoryStorage({
      [LEGACY_PASSPORT_STORAGE_KEY_V1]: JSON.stringify({
        lastKnownWell: 'Within 30 mins',
        onBloodThinners: 'yes',
        patientAge: '64',
        emergencyContactPhone: '9876543210',
        createdAtIso: '2026-12-01T10:00:00.000Z',
      }),
    });

    const loaded = loadSemiPersistentPassport(storage);
    expect(loaded.hasSavedValues).toBe(true);
    expect(loaded.savedAtIso).toBeNull();
    expect(loaded.fields).toEqual({
      onBloodThinners: 'yes',
      patientAge: '64',
      emergencyContactPhone: '9876543210',
    });

    expect(storage.getItem(LEGACY_PASSPORT_STORAGE_KEY_V1)).toBeNull();
    const rawV2 = storage.getItem(PASSPORT_STORAGE_KEY_V2);
    expect(rawV2).not.toBeNull();
    const parsedV2 = JSON.parse(rawV2 ?? '{}') as Record<string, unknown>;
    expect(parsedV2.lastKnownWell).toBeUndefined();
    expect(parsedV2.createdAtIso).toBeUndefined();
    expect(parsedV2.savedAtIso).toBeNull();
    expect(parsedV2.patientAge).toBe('64');
  });

  it('degrades silently without throwing when Storage methods throw', () => {
    const throwingStorage: Storage = {
      get length(): number {
        throw new Error('SecurityError');
      },
      clear() {
        throw new Error('SecurityError');
      },
      getItem() {
        throw new Error('SecurityError');
      },
      key() {
        throw new Error('SecurityError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };

    const loaded = loadSemiPersistentPassport(throwingStorage);
    expect(loaded.hasSavedValues).toBe(false);
    expect(loaded.fields).toEqual({
      onBloodThinners: 'unknown',
      patientAge: '',
      emergencyContactPhone: '',
    });

    expect(
      saveSemiPersistentPassport(
        {
          onBloodThinners: 'yes',
          patientAge: '65',
          emergencyContactPhone: '',
        },
        new Date('2026-12-06T09:00:00.000Z'),
        throwingStorage,
      ),
    ).toBeNull();

    expect(() => clearSemiPersistentPassport(throwingStorage)).not.toThrow();
  });

  it('formats savedAtIso per locale without throwing', () => {
    const iso = '2026-12-06T09:00:00.000Z';
    expect(formatSavedAtLocale(iso, 'en').length).toBeGreaterThan(0);
    expect(formatSavedAtLocale(iso, 'hi').length).toBeGreaterThan(0);
    expect(formatSavedAtLocale(iso, 'mr').length).toBeGreaterThan(0);
    expect(formatSavedAtLocale('not-a-date', 'en')).toBe('not-a-date');
  });

  it('handles invalid coordinates, non-string sanitizers, and empty saves cleanly', () => {
    expect(buildSafeMapsUrl(Number.NaN, 73.85)).toBe(
      'https://www.google.com/maps',
    );
    expect(buildSafeMapsUrl(95, 73.85)).toBe('https://www.google.com/maps');
    expect(sanitizeAge(123)).toBe('');
    expect(sanitizeAge('121')).toBe('');
    expect(sanitizePhoneNumber(9988)).toBe('');
    expect(sanitizePhoneNumber('123')).toBe('');

    const store = createMemoryStorage({
      [PASSPORT_STORAGE_KEY_V2]: JSON.stringify({
        onBloodThinners: 'unknown',
        patientAge: '',
        emergencyContactPhone: '',
      }),
    });
    expect(loadSemiPersistentPassport(store).hasSavedValues).toBe(false);
    expect(store.getItem(PASSPORT_STORAGE_KEY_V2)).toBeNull();

    // Saving empty fields removes existing v2 key and returns null
    store.setItem(PASSPORT_STORAGE_KEY_V2, '{"patientAge":"50"}');
    expect(
      saveSemiPersistentPassport(
        {
          onBloodThinners: 'unknown',
          patientAge: '',
          emergencyContactPhone: '',
        },
        new Date('2026-12-06T09:00:00.000Z'),
        store,
      ),
    ).toBeNull();
    expect(store.getItem(PASSPORT_STORAGE_KEY_V2)).toBeNull();
  });
});
