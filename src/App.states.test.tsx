// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('App states: wake lock, offline toast, theme & haptics toggles', () => {
  const originalWakeLock = navigator.wakeLock;
  const originalServiceWorker = navigator.serviceWorker;
  const originalVibrate = navigator.vibrate;

  beforeEach(() => {
    const store = new Map<string, string>();
    const memoryStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k: string) => (store.has(k) ? (store.get(k) ?? null) : null),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => store.delete(k),
      setItem: (k: string, v: string) => store.set(k, v),
    };
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: memoryStorage,
    });
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
      })),
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: originalWakeLock,
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: originalServiceWorker,
    });
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: originalVibrate,
    });
  });

  it('requests wakeLock, shows one-time offline toast, and toggles theme, haptics, and Start Over', async () => {
    const releaseMock = vi.fn().mockResolvedValue(undefined);
    const requestWakeLockMock = vi
      .fn()
      .mockResolvedValue({ release: releaseMock });
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: requestWakeLockMock },
    });

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: Promise.resolve({}) },
    });

    const vibrateMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: vibrateMock,
    });

    render(<App />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(requestWakeLockMock).toHaveBeenCalledWith('screen');

    // LaunchSplash transitions cleanly into Calm Home via Skip intro
    expect(
      screen.getByRole('heading', { level: 1, name: 'Prana 108' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'In 60 seconds, spot stroke signs.',
      }),
    ).toBeTruthy();

    expect(screen.getByText('Ready to use offline')).toBeTruthy();

    // Dismiss offline toast
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Ready to use offline')).toBeNull();

    // Open unified Preferences sheet
    fireEvent.click(screen.getByRole('button', { name: 'Preferences' }));

    // Toggle theme Light -> Dark -> Light
    const themeBtn = screen.getByRole('button', { name: 'Dark theme' });
    fireEvent.click(themeBtn);
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Light theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');

    // Toggle haptics On -> Off -> On
    const hapticsBtn = screen.getByRole('button', { name: 'Haptics: On' });
    fireEvent.click(hapticsBtn);
    expect(screen.getByRole('button', { name: 'Haptics: Off' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Haptics: Off' }));
    expect(screen.getByRole('button', { name: 'Haptics: On' })).toBeTruthy();

    // Toggle Reduce Motion Off -> On and persist to localStorage
    const motionBtn = screen.getByRole('button', { name: 'Reduce motion' });
    expect(motionBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(motionBtn);
    expect(motionBtn.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.dataset.reduceMotion).toBe('true');
    expect(window.localStorage.getItem('befast_reduce_motion')).toBe('true');

    // Close Preferences sheet
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    // Interactive B-E-F-A-S-T preview on Calm Home
    fireEvent.click(screen.getByRole('button', { name: 'Speech' }));
    expect(screen.getByText('S — Speech')).toBeTruthy();

    // Enter wizard from Calm Home
    fireEvent.click(
      screen.getByRole('button', { name: 'Start 60-second check' }),
    );

    // Advance to Step 2 and step Back to confirm previous answer highlight
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Eyes' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      screen.getByRole('button', { name: 'No' }).getAttribute('aria-pressed'),
    ).toBe('true');

    // Open BE-FAST Guide mid-wizard -> verify Resume Check + Paused at Step 1 -> return via Resume
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preferences' }));
    fireEvent.click(screen.getByRole('button', { name: 'BE-FAST Guide' }));
    expect(screen.getByText('Paused at Step 2 of 5')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resume check' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Eyes' }),
    ).toBeTruthy();

    // Complete remaining 4 steps to Monitor and test Start Over resets back to Balance
    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'No' }));
    }
    expect(releaseMock).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Start Over' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Balance' }),
    ).toBeTruthy();

    // Re-open BE-FAST Guide via Preferences, expand trust note, and return cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Preferences' }));
    fireEvent.click(screen.getByRole('button', { name: 'BE-FAST Guide' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Why trust this app?' }),
    );
    expect(
      screen.getByText(/standard clinical BE-FAST stroke screening/i),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Start 60-second check' }),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Balance' }),
    ).toBeTruthy();
  });

  it('escalates conservatively when "Not sure" is selected across BE-FAST steps', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Start 60-second check' }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Not Sure' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      screen
        .getByRole('button', { name: 'Not Sure' })
        .getAttribute('aria-pressed'),
    ).toBe('true');

    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(
        screen.getByRole('button', { name: i === 0 ? 'Not Sure' : 'No' }),
      );
    }

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Emergency Stroke Escalation/i,
      }),
    ).toBeTruthy();
  });
});
