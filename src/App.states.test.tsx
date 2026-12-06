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
    expect(screen.getByText('Ready to use offline')).toBeTruthy();

    // Dismiss offline toast
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Ready to use offline')).toBeNull();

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

    // Complete 5 steps to Monitor and test Start Over resets back to Balance
    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'No' }));
    }
    expect(releaseMock).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Start Over' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Balance' }),
    ).toBeTruthy();
  });
});
