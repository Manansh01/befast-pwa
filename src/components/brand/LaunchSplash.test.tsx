// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost/" }
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '../../constants/app';
import { LaunchSplash } from './LaunchSplash';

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

describe('LaunchSplash 7.5s every-launch choreography', () => {
  const originalVibrate = navigator.vibrate;

  beforeEach(() => {
    vi.useFakeTimers();
    const memoryStorage = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: memoryStorage,
    });
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: originalVibrate,
    });
    window.history.replaceState({}, '', '/');
  });

  it('plays the full 7.5s ECG-to-Heart-108 showcase and fires R-peak haptic at 1100ms', () => {
    const vibrateMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: vibrateMock,
    });
    const onComplete = vi.fn();

    const { container } = render(
      <LaunchSplash
        language="en"
        reducedMotion={false}
        hapticsEnabled={true}
        onComplete={onComplete}
      />,
    );

    const section = container.querySelector('section[data-launch-mode]');
    expect(section?.getAttribute('data-launch-mode')).toBe('showcase');
    expect(container.querySelector('.prana-stroke-ecg')).not.toBeNull();
    expect(
      screen
        .getByRole('link', { name: 'Call 108 Ambulance' })
        .getAttribute('href'),
    ).toBe('tel:108');

    // R-peak haptic at 1100ms
    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(vibrateMock).toHaveBeenCalledWith(20);
    expect(onComplete).not.toHaveBeenCalled();

    // Still visible through 6900ms handoff start, completes at 7500ms
    act(() => {
      vi.advanceTimersByTime(5800);
    });
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('continues playing full 7.5s showcase on subsequent launches (no repeat skip collapse)', () => {
    window.localStorage.setItem(STORAGE_KEYS.pranaSeenLaunch, 'true');
    const onComplete = vi.fn();

    const { container } = render(
      <LaunchSplash
        language="en"
        reducedMotion={false}
        hapticsEnabled={true}
        onComplete={onComplete}
      />,
    );

    const section = container.querySelector('section[data-launch-mode]');
    expect(section?.getAttribute('data-launch-mode')).toBe('showcase');
    expect(container.querySelector('.prana-stroke-ecg')).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(5500);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('plays full 7.5s animation when ?replaySplash=1 is set even under reducedMotion', () => {
    window.history.replaceState({}, '', '/?replaySplash=1');
    const onComplete = vi.fn();

    const { container } = render(
      <LaunchSplash
        language="en"
        reducedMotion={true}
        onComplete={onComplete}
      />,
    );

    expect(
      container.querySelector('section')?.getAttribute('data-launch-mode'),
    ).toBe('showcase');

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(7100);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('uses an instant crisp fade when reducedMotion is enabled and supports immediate skip', () => {
    const onComplete = vi.fn();
    const { container } = render(
      <LaunchSplash
        language="en"
        reducedMotion={true}
        onComplete={onComplete}
      />,
    );

    expect(
      container.querySelector('section')?.getAttribute('data-launch-mode'),
    ).toBe('reduced');
    expect(container.querySelector('.prana-stroke-ecg')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(140);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);

    cleanup();
    const onSkip = vi.fn();
    render(
      <LaunchSplash language="en" reducedMotion={false} onComplete={onSkip} />,
    );
    const skipBtn = screen.getByRole('button', { name: 'Skip intro' });
    fireEvent.click(skipBtn);
    expect(onSkip).toHaveBeenCalledTimes(1);
    fireEvent.click(skipBtn);
    expect(onSkip).toHaveBeenCalledTimes(1);
  });
});
