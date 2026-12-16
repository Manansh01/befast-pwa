// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost/" }
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TriageOutcome } from '../engine/triageEngine';
import {
  LEGACY_PASSPORT_STORAGE_KEY_V1,
  PASSPORT_STORAGE_KEY_V2,
} from '../utils/passport';
import { StrokePassportCard } from './StrokePassportCard';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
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

const ESCALATION_OUTCOME: TriageOutcome = {
  severity: 'EMERGENCY_ESCALATE',
  escalateImmediately: true,
  positiveSigns: ['balance', 'arm'],
  unsureSigns: ['speech'],
  showAmbulance108: true,
  ambulanceTelUri: 'tel:108',
  reasonCode: 'POSITIVE_SIGN_DETECTED',
};

function getWhatsAppPayloadText(): string {
  const link = screen.getByRole('link', { name: /Share via WhatsApp/i });
  const href = link.getAttribute('href') ?? '';
  const encoded = href.replace('https://wa.me/?text=', '');
  return decodeURIComponent(encoded);
}

describe('StrokePassportCard confirmation & episode reset', () => {
  beforeEach(() => {
    const memoryStorage = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      value: memoryStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'localStorage', {
      value: memoryStorage,
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('shows confirmation banner for saved v2 values, excludes them until "Yes, use", then includes them', () => {
    window.localStorage.setItem(
      PASSPORT_STORAGE_KEY_V2,
      JSON.stringify({
        onBloodThinners: 'yes',
        patientAge: '68',
        emergencyContactPhone: '9876543210',
        savedAtIso: '2026-12-05T10:30:00.000Z',
      }),
    );

    render(<StrokePassportCard language="en" outcome={ESCALATION_OUTCOME} />);

    expect(
      screen.getByText(/Saved details from .*Still correct\?/i),
    ).toBeTruthy();
    expect(
      screen.getByText(/Unconfirmed — excluded until confirmed/i),
    ).toBeTruthy();

    const beforeConfirmPayload = getWhatsAppPayloadText();
    expect(beforeConfirmPayload).toContain('Last known well: not provided');
    expect(beforeConfirmPayload).toContain('Blood thinners: not provided');
    expect(beforeConfirmPayload).toContain('Patient age: not provided');
    expect(beforeConfirmPayload).toContain('Emergency contact: not provided');

    fireEvent.click(screen.getByRole('button', { name: 'Yes, use' }));

    expect(
      screen.queryByText(/Saved details from .*Still correct\?/i),
    ).toBeNull();
    expect(
      screen.queryByText(/Unconfirmed — excluded until confirmed/i),
    ).toBeNull();

    const afterConfirmPayload = getWhatsAppPayloadText();
    expect(afterConfirmPayload).toContain('Blood thinners: yes');
    expect(afterConfirmPayload).toContain('Patient age: 68');
    expect(afterConfirmPayload).toContain('Emergency contact: 9876543210');
  });

  it('shows dateless banner for migrated v1 data and removes values when "Clear" is tapped', () => {
    window.localStorage.setItem(
      LEGACY_PASSPORT_STORAGE_KEY_V1,
      JSON.stringify({
        lastKnownWell: 'Within 30 mins',
        onBloodThinners: 'no',
        patientAge: '70',
        emergencyContactPhone: '9988776655',
        createdAtIso: '2026-12-01T00:00:00.000Z',
      }),
    );

    render(<StrokePassportCard language="en" outcome={ESCALATION_OUTCOME} />);

    expect(
      screen.getByText('Saved details from a previous session. Still correct?'),
    ).toBeTruthy();
    expect(getWhatsAppPayloadText()).toContain('Last known well: not provided');
    expect(getWhatsAppPayloadText()).toContain('Patient age: not provided');

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(
      screen.queryByText(
        'Saved details from a previous session. Still correct?',
      ),
    ).toBeNull();
    expect(window.localStorage.getItem(PASSPORT_STORAGE_KEY_V2)).toBeNull();
    expect(
      window.localStorage.getItem(LEGACY_PASSPORT_STORAGE_KEY_V1),
    ).toBeNull();
    expect(
      (screen.getByLabelText('Patient Age') as HTMLInputElement).value,
    ).toBe('');
  });

  it('resets per-episode LKW on Start Over remount (new key) and clears everything on Clear Saved Passport', () => {
    const { rerender } = render(
      <StrokePassportCard key={1} language="en" outcome={ESCALATION_OUTCOME} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Within 30 mins' }));
    fireEvent.change(screen.getByLabelText('Patient Age'), {
      target: { value: '64' },
    });

    expect(getWhatsAppPayloadText()).toMatch(
      /Last known well: Within 30 mins \(selected at \d{2}:\d{2}\)/,
    );

    // Simulate Start Over -> new triageEpisodeId remount
    rerender(
      <StrokePassportCard key={2} language="en" outcome={ESCALATION_OUTCOME} />,
    );

    // LKW must be reset for the new episode while saved age requires confirmation
    expect(getWhatsAppPayloadText()).toContain('Last known well: not provided');
    expect(
      screen.getByText(/Saved details from .*Still correct\?/i),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Clear Saved Passport' }),
    );
    expect(
      screen.queryByText(/Saved details from .*Still correct\?/i),
    ).toBeNull();
    expect(window.localStorage.getItem(PASSPORT_STORAGE_KEY_V2)).toBeNull();
    expect(
      (screen.getByLabelText('Patient Age') as HTMLInputElement).value,
    ).toBe('');
    expect(getWhatsAppPayloadText()).toContain('Patient age: not provided');
  });

  it('updates blood thinners and emergency contact fields and persists them to v2 storage', () => {
    render(<StrokePassportCard language="en" outcome={ESCALATION_OUTCOME} />);

    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    fireEvent.change(screen.getByLabelText('Family Contact'), {
      target: { value: '+919822112233' },
    });

    const payload = getWhatsAppPayloadText();
    expect(payload).toContain('Blood thinners: yes');
    expect(payload).toContain('Emergency contact: +919822112233');

    const stored = JSON.parse(
      window.localStorage.getItem(PASSPORT_STORAGE_KEY_V2) ?? '{}',
    ) as { onBloodThinners?: string; emergencyContactPhone?: string };
    expect(stored.onBloodThinners).toBe('yes');
    expect(stored.emergencyContactPhone).toBe('+919822112233');
  });
});
