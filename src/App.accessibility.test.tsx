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

describe('App accessibility, focus management, metadata, TTS honesty & axe', () => {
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

  it('does not steal focus or announce on load/language change; moves focus & updates live region on step & outcome changes', async () => {
    const { container } = render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Prana 108' }),
    ).toBeTruthy();
    expect(document.activeElement).toBe(document.body);

    // Enter Calm Home from LaunchSplash, then check live region & language switch
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'In 60 seconds, spot stroke signs.',
      }),
    ).toBeTruthy();

    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).not.toBeNull();
    expect(liveRegion?.textContent).toBe('');

    // Language switch updates <html lang> and document.title without moving focus or announcing
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(document.documentElement.lang).toBe('hi');
    expect(document.title).toBe('BE-FAST ब्रेन स्ट्रोक जांच | 108 कॉल');
    expect(liveRegion?.textContent).toBe('');

    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('BE-FAST Stroke Check | Call 108');
    expect(liveRegion?.textContent).toBe('');

    fireEvent.click(
      screen.getByRole('button', { name: 'Start 60-second check' }),
    );
    const initialWizardHeading = screen.getByRole('heading', {
      level: 1,
      name: 'Balance',
    });
    expect(document.activeElement).toBe(initialWizardHeading);

    // Step 1 -> Step 2 (Next) moves focus to new <h1> and updates same mounted live region
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    const step2Heading = screen.getByRole('heading', {
      level: 1,
      name: 'Eyes',
    });
    expect(document.activeElement).toBe(step2Heading);
    expect(container.querySelector('[aria-live="polite"]')).toBe(liveRegion);
    expect(liveRegion?.textContent).toBe('Step 2 of 5: Eyes');

    // Step 2 -> Step 1 (Back) moves focus back to Balance <h1>
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    const step1Heading = screen.getByRole('heading', {
      level: 1,
      name: 'Balance',
    });
    expect(document.activeElement).toBe(step1Heading);
    expect(liveRegion?.textContent).toBe('Step 1 of 5: Balance');

    // Complete remaining steps to Escalation -> focus lands on Escalation <h1>
    fireEvent.click(screen.getByRole('button', { name: 'Yes' })); // Balance
    fireEvent.click(screen.getByRole('button', { name: 'No' })); // Eyes
    fireEvent.click(screen.getByRole('button', { name: 'No' })); // Face
    fireEvent.click(screen.getByRole('button', { name: 'No' })); // Arm
    fireEvent.click(screen.getByRole('button', { name: 'No' })); // Speech

    const escalateHeading = screen.getByRole('heading', {
      level: 1,
      name: 'Emergency Stroke Escalation',
    });
    expect(document.activeElement).toBe(escalateHeading);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(liveRegion?.textContent).toBe('Emergency Stroke Escalation');
  });

  it('moves focus to Monitor heading when all 5 BE-FAST steps are No', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Start 60-second check' }),
    );
    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'No' }));
    }

    const monitorHeading = screen.getByRole('heading', {
      level: 1,
      name: 'No BE-FAST Signs Reported',
    });
    expect(document.activeElement).toBe(monitorHeading);
    expect(document.querySelectorAll('h1')).toHaveLength(1);
  });

  it('shows Marathi-to-Hindi TTS fallback note when Listen is tapped and disables Listen with aria-disabled when no voices exist', async () => {
    // 1. Marathi with only Hindi voice available
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Start 60-second check' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'मराठी' }));

    const listenBtnMr = screen.getByRole('button', { name: 'ऐका' });
    await act(async () => {
      fireEvent.click(listenBtnMr);
    });

    expect(screen.getByText('या फोनवर आवाज हिंदी मध्ये ऐकवली गेली.')).toBeTruthy();

    // Language switch cancels active speech
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(window.speechSynthesis.cancel).toHaveBeenCalled();

    cleanup();
    clearTtsVoiceCache();

    // 2. No voices available -> Listen uses aria-disabled, remains focusable, shows explanation
    vi.useFakeTimers();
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
      screen.getByRole('button', { name: 'Start 60-second check' }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    const listenBtnEn = screen.getByRole('button', { name: 'Listen' });
    expect(listenBtnEn.getAttribute('aria-disabled')).toBe('true');
    expect(listenBtnEn.hasAttribute('disabled')).toBe(false);
    listenBtnEn.focus();
    expect(document.activeElement).toBe(listenBtnEn);
    expect(
      screen.getByText(
        'Audio readout is unavailable on this device. Read the check below.',
      ),
    ).toBeTruthy();
  });

  it('passes vitest-axe accessibility checks (excluding color-contrast) on IntroSplash, Calm Home, Wizard, and Escalation screens in English', async () => {
    const { container } = render(<App />);

    // LaunchSplash screen
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Prana 108',
      }),
    ).toBeTruthy();
    const introResults = await axe(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(introResults.violations).toEqual([]);

    // Calm Home screen
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'In 60 seconds, spot stroke signs.',
      }),
    ).toBeTruthy();
    const homeResults = await axe(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(homeResults.violations).toEqual([]);

    // Wizard screen
    fireEvent.click(
      screen.getByRole('button', { name: 'Start 60-second check' }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Balance' }),
      ).toBeTruthy();
    });
    const wizardResults = await axe(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(wizardResults.violations).toEqual([]);

    // Advance to Escalation screen
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    fireEvent.click(screen.getByRole('button', { name: 'No' }));

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Emergency Stroke Escalation',
      }),
    ).toBeTruthy();

    await screen.findByRole('heading', {
      level: 2,
      name: 'Emergency Stroke Passport',
    });

    const escalationResults = await axe(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(escalationResults.violations).toEqual([]);
  });
});
