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
import { acceptPrivacyNotice } from './utils/medicalProfile';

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

    // Skip intro -> acknowledge Privacy Notice
    expect(
      screen.getByRole('heading', { level: 1, name: 'Prana 108' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    fireEvent.click(screen.getByRole('button', { name: 'I Understand' }));

    expect(
      screen.getByRole('heading', { level: 1, name: /Prana\s+108/i }),
    ).toBeTruthy();

    // Open Settings & Medical ID drawer
    fireEvent.click(
      screen.getByRole('button', { name: 'Settings and Medical ID' }),
    );

    // Toggle theme Light -> Dark -> Light
    fireEvent.click(screen.getByRole('button', { name: 'Graphite' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Daylight' }));
    expect(document.documentElement.dataset.theme).toBe('light');

    // Toggle haptics ON -> OFF -> ON
    const hapticsSwitch = screen.getByRole('switch', {
      name: /Tactile haptics/i,
    });
    expect(hapticsSwitch.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(hapticsSwitch);
    expect(hapticsSwitch.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(hapticsSwitch);
    expect(hapticsSwitch.getAttribute('aria-checked')).toBe('true');

    // Toggle Reduce motion OFF -> ON and persist
    const motionSwitch = screen.getByRole('switch', {
      name: /Reduce motion/i,
    });
    expect(motionSwitch.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(motionSwitch);
    expect(motionSwitch.getAttribute('aria-checked')).toBe('true');
    expect(document.documentElement.dataset.reduceMotion).toBe('true');
    expect(window.localStorage.getItem('befast_reduce_motion')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    // Enter Neuro (BE-FAST) triage wizard -> activates wakeLock + offline toast
    fireEvent.click(
      screen.getByRole('button', { name: /Face \/ Speech \/ Balance/i }),
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(requestWakeLockMock).toHaveBeenCalledWith('screen');
    expect(screen.getByText('Ready to use offline')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Ready to use offline')).toBeNull();

    // Advance to Step 2 and step Back to confirm previous answer highlight
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(
      screen.getByRole('heading', { level: 2, name: 'Eyes (E)' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      screen.getByRole('button', { name: 'No' }).getAttribute('aria-pressed'),
    ).toBe('true');

    // Complete all 7 neuro steps as No -> Monitor screen -> Re-run Symptom Check back to Balance (B)
    for (let i = 0; i < 7; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'No' }));
    }
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'No Critical Red Flags Reported',
      }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Re-run Symptom Check' }),
    );
    expect(
      screen.getByRole('heading', { level: 2, name: 'Balance (B)' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(
      screen.getByRole('heading', { level: 1, name: /Prana\s+108/i }),
    ).toBeTruthy();
    expect(releaseMock).toHaveBeenCalled();
  });

  it('escalates conservatively when "Not Sure" is selected across BE-FAST steps', async () => {
    acceptPrivacyNotice();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Face \/ Speech \/ Balance/i }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Not Sure' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      screen
        .getByRole('button', { name: 'Not Sure' })
        .getAttribute('aria-pressed'),
    ).toBe('true');

    for (let i = 0; i < 7; i += 1) {
      fireEvent.click(
        screen.getByRole('button', { name: i === 0 ? 'Not Sure' : 'No' }),
      );
    }

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Stroke & Brain \(BE-FAST\)/i,
      }),
    ).toBeTruthy();
  });
});
