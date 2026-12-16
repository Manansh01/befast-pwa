// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { StrokePassportCard } from './StrokePassportCard';
import type { TriageOutcome } from '../engine/triageEngine';

const ESCALATE_OUTCOME: TriageOutcome = {
  severity: 'EMERGENCY_ESCALATE',
  escalateImmediately: true,
  showAmbulance108: true,
  reasonCode: 'POSITIVE_SIGN_DETECTED',
  positiveSigns: ['face'],
  unsureSigns: [],
  ambulanceTelUri: 'tel:108',
};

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
      store.set(key, String(value));
    },
  };
}

describe('UX touches: LKW timer, clipboard fallback, install banner', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: createMemoryStorage(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('updates Last-Known-Well timer every minute and cleans up interval on unmount', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T10:00:00Z'));
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');

    const { unmount } = render(
      <StrokePassportCard language="en" outcome={ESCALATE_OUTCOME} />,
    );

    const chip = screen.getByTestId('lkw-timer-chip');
    expect(chip.textContent).toContain('Set when they were last well');

    fireEvent.click(screen.getByRole('button', { name: 'Within 30 mins' }));
    expect(chip.textContent).toContain('Time since last known well: 0 min');

    act(() => {
      vi.advanceTimersByTime(80 * 60_000);
    });
    expect(chip.textContent).toContain(
      'Time since last known well: 1 h 20 min',
    );

    unmount();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  it('falls back to document.execCommand copy when navigator.clipboard is unavailable', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      writable: true,
      configurable: true,
      value: undefined,
    });
    const execCommandMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', {
      writable: true,
      configurable: true,
      value: execCommandMock,
    });

    const onAnnounce = vi.fn();
    render(
      <StrokePassportCard
        language="en"
        outcome={ESCALATE_OUTCOME}
        onAnnounce={onAnnounce}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy summary' }));
    });

    expect(execCommandMock).toHaveBeenCalledWith('copy');
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(onAnnounce).toHaveBeenCalledWith('Summary copied to clipboard');

    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copied' }));
    });
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByRole('button', { name: 'Copy summary' })).toBeTruthy();
  });

  it('shows friendly fallback note when both clipboard API and execCommand fail', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      writable: true,
      configurable: true,
      value: {
        writeText: vi.fn().mockRejectedValue(new Error('denied')),
      },
    });
    Object.defineProperty(document, 'execCommand', {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue(false),
    });

    render(<StrokePassportCard language="en" outcome={ESCALATE_OUTCOME} />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy summary' }));
    });

    expect(
      screen.getByText('Could not copy automatically — use Share below'),
    ).toBeTruthy();
  });

  it('never shows install banner on step 1, shows on step 2, and remembers dismissal', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Start 60-second check' }),
    );

    const promptEvent = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(promptEvent, {
      prompt: vi.fn().mockResolvedValue(undefined),
      userChoice: Promise.resolve({ outcome: 'dismissed' as const }),
    });

    act(() => {
      window.dispatchEvent(promptEvent);
    });

    // Must not auto-show on step 1
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();

    // Advance to step 2
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(screen.getByRole('button', { name: 'Install app' })).toBeTruthy();

    // Dismiss and verify persistence
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
    expect(window.localStorage.getItem('befast_install_dismissed')).toBe(
      'true',
    );

    // Also verify Install app triggers prompt() and hides banner
    cleanup();
    window.localStorage.clear();
    render(<App />);
    const promptFn = vi.fn().mockResolvedValue(undefined);
    const secondPrompt = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(secondPrompt, {
      prompt: promptFn,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    act(() => {
      window.dispatchEvent(secondPrompt);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Skip intro' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Start 60-second check' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Install app' }));
    });
    expect(promptFn).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
  });
});
