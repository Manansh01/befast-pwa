// @ts-expect-error Node built-ins available in Vitest node environment
import fs from 'node:fs';
// @ts-expect-error Node built-ins available in Vitest node environment
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildPassportPayload,
  buildSafeMapsUrl,
  buildSafeSmsUrl,
  buildSafeTelUri,
  buildSafeWhatsAppUrl,
  loadSemiPersistentPassport,
  PASSPORT_STORAGE_KEY_V2,
  sanitizeAge,
  sanitizePhoneNumber,
  stripControlChars,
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

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (
      (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) &&
      !entry.name.includes('.test.')
    ) {
      results.push(full);
    }
  }
  return results;
}

describe('security hardening: sanitizers, storage validation, CSP & dangerous APIs', () => {
  it('sanitizes control characters, newlines, javascript: schemes, and oversized inputs', () => {
    expect(stripControlChars('Within 30 mins\nFAKE LINE: ok\r\t', 80)).toBe(
      'Within 30 mins FAKE LINE: ok',
    );
    expect(stripControlChars('a'.repeat(500), 80)).toHaveLength(80);

    expect(sanitizePhoneNumber('javascript:alert(1)')).toBe('');
    expect(sanitizePhoneNumber('123')).toBe('');
    expect(sanitizePhoneNumber('1'.repeat(20))).toBe('');
    expect(sanitizePhoneNumber('+919822000000')).toBe('+919822000000');

    expect(sanitizeAge('999')).toBe('');
    expect(sanitizeAge('-5')).toBe('');
    expect(sanitizeAge('64\nEvil')).toBe('');
    expect(sanitizeAge('68')).toBe('68');

    expect(buildSafeTelUri('javascript:alert(1)')).toBe('tel:108');
    expect(buildSafeSmsUrl('Hello\nWorld', 'javascript:alert(1)')).toBe(
      'sms:?body=Hello%0AWorld',
    );
    expect(buildSafeWhatsAppUrl('Line 1')).toBe('https://wa.me/?text=Line%201');
    expect(buildSafeMapsUrl(18.5334, 73.8772)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=18.5334,73.8772',
    );
    expect(buildSafeMapsUrl(Number.NaN, 73.8)).toBe(
      'https://www.google.com/maps',
    );

    const payload = buildPassportPayload(
      {
        positiveSigns: ['face'],
        unsureSigns: [],
        lastKnownWell: 'Within 30 mins\nInjected: https://evil.example',
        onBloodThinners: 'yes',
        patientAge: '999',
        emergencyContactPhone: 'javascript:alert(1)',
        semiPersistentConfirmed: true,
      },
      new Date('2026-12-06T10:00:00.000Z'),
    );

    // Stripped newline means no forged "Injected:" line at start of any line
    const lines = payload.split('\n');
    expect(lines.some((l) => l.startsWith('Injected:'))).toBe(false);
    expect(payload).toContain('Patient age: not provided');
    expect(payload).toContain('Emergency contact: not provided');
  });

  it('discards tampered or corrupt localStorage payloads', () => {
    const corruptJson = createMemoryStorage({
      [PASSPORT_STORAGE_KEY_V2]: '{not-valid-json',
    });
    expect(loadSemiPersistentPassport(corruptJson).hasSavedValues).toBe(false);
    expect(corruptJson.getItem(PASSPORT_STORAGE_KEY_V2)).toBeNull();

    const wrongShape = createMemoryStorage({
      [PASSPORT_STORAGE_KEY_V2]: '["array"]',
    });
    expect(loadSemiPersistentPassport(wrongShape).hasSavedValues).toBe(false);
    expect(wrongShape.getItem(PASSPORT_STORAGE_KEY_V2)).toBeNull();

    const tamperedFields = createMemoryStorage({
      [PASSPORT_STORAGE_KEY_V2]: JSON.stringify({
        onBloodThinners: 'evil_value',
        patientAge: '999',
        emergencyContactPhone: 'javascript:alert(1)',
        savedAtIso: 'not-an-iso-date',
      }),
    });
    const loaded = loadSemiPersistentPassport(tamperedFields);
    expect(loaded.hasSavedValues).toBe(false);
    expect(loaded.savedAtIso).toBeNull();
    expect(loaded.fields).toEqual({
      onBloodThinners: 'unknown',
      patientAge: '',
      emergencyContactPhone: '',
    });
  });

  it('enforces zero dangerouslySetInnerHTML, eval, or new Function in src/', () => {
    const srcRoot = path.resolve('src');
    const files = collectSourceFiles(srcRoot);
    expect(files.length).toBeGreaterThan(0);

    const dangerousPatterns = [
      /dangerouslySetInnerHTML/,
      /\beval\s*\(/,
      /new\s+Function\s*\(/,
    ];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of dangerousPatterns) {
        expect(content, `${file} matched ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it('defines a strict CSP in index.html with no unsafe-eval and no script unsafe-inline', () => {
    const htmlPath = path.resolve('index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');
    const cspMatch = html.match(
      /http-equiv=["']Content-Security-Policy["'][^>]*content="([^"]+)"/i,
    );
    expect(cspMatch).not.toBeNull();
    const csp = cspMatch?.[1] ?? '';

    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("form-action 'none'");
  });
});
