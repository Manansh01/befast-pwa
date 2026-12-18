// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost/" }
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { acceptPrivacyNotice } from './utils/medicalProfile';
import { clearTtsVoiceCache } from './utils/tts';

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

function makeVoice(name: string, lang: string): SpeechSynthesisVoice {
  return {
    default: false,
    lang,
    localService: true,
    name,
    voiceURI: name,
  };
}

class MockUtterance {
  text: string;
  lang = '';
  voice: SpeechSynthesisVoice | null = null;
  rate = 1;
  pitch = 1;
  volume = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

describe('App accessibility, focus management, metadata, TTS & axe', () => {
  beforeEach(() => {
    clearTtsVoiceCache();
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
    acceptPrivacyNotice();

    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [
          makeVoice('Google India English', 'en-IN'),
          makeVoice('Google हिन्दी', 'hi-IN'),
        ],
        cancel: vi.fn(),
        speak: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
      configurable: true,
    });

    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition: (
          _success: PositionCallback,
          error: PositionErrorCallback,
        ) => {
          error({
            code: 1,
            message: 'denied',
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3,
          } as GeolocationPositionError);
        },
      },
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    clearTtsVoiceCache();
  });

  it('updates html lang & title via Settings and moves focus across triage steps & escalation', () => {
    const { container } = render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Prana 108' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    expect(
      screen.getByRole('heading', { level: 1, name: /Prana\s+108/i }),
    ).toBeTruthy();

    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).not.toBeNull();

    // Switch language via Settings Drawer -> updates <html lang> and document.title
    fireEvent.click(
      screen.getByRole('button', { name: 'Settings and Medical ID' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(document.documentElement.lang).toBe('hi');
    expect(document.title).toContain('Prana 108');

    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(document.documentElement.lang).toBe('en');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    // Enter Neuro Triage Wizard
    fireEvent.click(
      screen.getByRole('button', { name: /Face \/ Speech \/ Balance/i }),
    );
    const step1Heading = screen.getByRole('heading', {
      level: 2,
      name: 'Balance (B)',
    });
    expect(document.activeElement).toBe(step1Heading);

    // Step 1 -> Step 2 moves focus to new step heading
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    const step2Heading = screen.getByRole('heading', {
      level: 2,
      name: 'Eyes (E)',
    });
    expect(document.activeElement).toBe(step2Heading);

    // Step 2 -> Step 1 moves focus back to Balance (B)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 2, name: 'Balance (B)' }),
    );

    // Complete remaining steps to Escalation -> focus lands on Escalation <h1>
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    for (let i = 0; i < 6; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'No' }));
    }

    const escalateHeading = screen.getByRole('heading', {
      level: 1,
      name: 'Stroke & Brain (BE-FAST)',
    });
    expect(document.activeElement).toBe(escalateHeading);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
  });

  it('moves focus to Monitor heading when all neuro steps are No', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Face \/ Speech \/ Balance/i }),
    );
    for (let i = 0; i < 7; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'No' }));
    }

    const monitorHeading = screen.getByRole('heading', {
      level: 1,
      name: 'No Critical Red Flags Reported',
    });
    expect(document.activeElement).toBe(monitorHeading);
    expect(document.querySelectorAll('h1')).toHaveLength(1);
  });

  it('speaks prompt when Listen is clicked and degrades gracefully when speechSynthesis voices are unavailable', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Face \/ Speech \/ Balance/i }),
    );

    const listenBtn = screen.getByRole('button', { name: 'Listen' });
    await act(async () => {
      fireEvent.click(listenBtn);
    });
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);

    cleanup();
    clearTtsVoiceCache();

    // Unavailable voices -> Listen never throws and speechSynthesis stays optional
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [],
        cancel: vi.fn(),
        speak: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
      configurable: true,
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Face \/ Speech \/ Balance/i }),
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Listen' }));
    });
    expect(
      screen.getByRole('heading', { level: 2, name: 'Balance (B)' }),
    ).toBeTruthy();
  });

  it('passes vitest-axe accessibility checks (excluding color-contrast) on LaunchSplash, PranaHome, Wizard, and Escalation screens', async () => {
    const { container } = render(<App />);

    // LaunchSplash
    expect(
      screen.getByRole('heading', { level: 1, name: 'Prana 108' }),
    ).toBeTruthy();
    const introResults = await axe(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(introResults.violations).toEqual([]);

    // PranaHome
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    expect(
      screen.getByRole('heading', { level: 1, name: /Prana\s+108/i }),
    ).toBeTruthy();
    const homeResults = await axe(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(homeResults.violations).toEqual([]);

    // PranaTriageWizard
    fireEvent.click(
      screen.getByRole('button', { name: /Face \/ Speech \/ Balance/i }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 2, name: 'Balance (B)' }),
      ).toBeTruthy();
    });
    const wizardResults = await axe(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(wizardResults.violations).toEqual([]);

    // EmergencyEscalationView
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    for (let i = 0; i < 6; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'No' }));
    }

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Stroke & Brain (BE-FAST)',
      }),
    ).toBeTruthy();

    await screen.findByRole(
      'heading',
      {
        level: 2,
        name: 'Emergency Stroke Passport',
      },
      { timeout: 5000 },
    );

    const escalationResults = await axe(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(escalationResults.violations).toEqual([]);
  });
});
