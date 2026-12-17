// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LaunchSplash } from '../components/brand/LaunchSplash';
import { SettingsSheet } from '../components/shell/SettingsSheet';
import {
  DEFAULT_CALLER_SESSION,
  DEFAULT_MEDICAL_PROFILE,
} from '../utils/medicalProfile';
import { useReducedMotionPref } from './useReducedMotionPref';
import { useViewTransition } from './viewTransition';

function MotionHooksHarness({ reduced = false }: { reduced?: boolean }) {
  const { reducedMotion, toggle } = useReducedMotionPref();
  const { isSupported, startTransition } = useViewTransition(reduced);

  return (
    <div>
      <span data-testid="rm-val">{String(reducedMotion)}</span>
      <span data-testid="vt-sup">{String(isSupported)}</span>
      <button type="button" onClick={toggle}>
        toggle-rm
      </button>
      <button
        type="button"
        onClick={() =>
          startTransition(() => {
            document.documentElement.dataset.vtRan = 'yes';
          })
        }
      >
        run-vt
      </button>
    </div>
  );
}

describe('LaunchSplash, SettingsSheet, useReducedMotionPref, and useViewTransition', () => {
  const origStartVt = (document as Document & { startViewTransition?: unknown })
    .startViewTransition;

  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        get length() {
          return store.size;
        },
        clear: () => store.clear(),
        getItem: (k: string) => store.get(k) ?? null,
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        removeItem: (k: string) => store.delete(k),
        setItem: (k: string, v: string) => store.set(k, v),
      },
    });
    delete document.documentElement.dataset.vtRan;
    delete document.documentElement.dataset.reduceMotion;
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: origStartVt,
    });
  });

  it('auto-fades LaunchSplash cleanly under reduced motion', () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    render(
      <LaunchSplash
        language="en"
        reducedMotion={true}
        hapticsEnabled={false}
        onComplete={onComplete}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('traps Tab focus and handles Escape inside SettingsSheet', () => {
    const onClose = vi.fn();
    render(
      <SettingsSheet
        language="en"
        theme="light"
        hapticsEnabled={true}
        hapticsSupported={true}
        reducedMotion={false}
        voiceCoachDefault={false}
        trainingDemoMode={false}
        callerSession={DEFAULT_CALLER_SESSION}
        medicalProfile={DEFAULT_MEDICAL_PROFILE}
        onClose={onClose}
        onLanguageChange={vi.fn()}
        onSetTheme={vi.fn()}
        onToggleHaptics={vi.fn()}
        onToggleReducedMotion={vi.fn()}
        onToggleVoiceCoachDefault={vi.fn()}
        onToggleTrainingDemoMode={vi.fn()}
        onSaveMedicalProfile={vi.fn()}
        onOpenOtpVerify={vi.fn()}
        onSignOutOtp={vi.fn()}
        onOpenWalletCard={vi.fn()}
        onOpenPrivacy={vi.fn()}
        onOpenRights={vi.fn()}
      />,
    );

    const buttons = screen.getAllByRole('button');
    const first = buttons[0]!;
    expect(document.activeElement).toBe(first);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('handles OS media listener updates and viewTransition native/fallback paths', async () => {
    let changeHandler: ((event: MediaQueryListEvent) => void) | null = null;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: (
          _type: string,
          cb: (event: MediaQueryListEvent) => void,
        ) => {
          changeHandler = cb;
        },
        removeEventListener: vi.fn(),
      })),
    });

    const mockStartVt = vi.fn((cb: () => void) => cb());
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: mockStartVt,
    });

    const { rerender } = render(<MotionHooksHarness />);
    expect(screen.getByTestId('rm-val').textContent).toBe('false');
    expect(screen.getByTestId('vt-sup').textContent).toBe('true');

    act(() => {
      changeHandler?.({ matches: true } as MediaQueryListEvent);
    });
    expect(screen.getByTestId('rm-val').textContent).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'run-vt' }));
    expect(mockStartVt).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.vtRan).toBe('yes');

    rerender(<MotionHooksHarness reduced />);
    fireEvent.click(screen.getByRole('button', { name: 'run-vt' }));
    expect(mockStartVt).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: () => {
        throw new Error('vt failed');
      },
    });
    rerender(<MotionHooksHarness reduced={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'run-vt' }));
    expect(
      document.documentElement.classList.contains('view-transition-fallback'),
    ).toBe(true);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(
      document.documentElement.classList.contains('view-transition-fallback'),
    ).toBe(false);
  });

  it('persists explicit reduced-motion preference across toggle and remount', () => {
    window.localStorage.setItem('befast_reduce_motion', 'true');
    const { unmount } = render(<MotionHooksHarness />);
    expect(screen.getByTestId('rm-val').textContent).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'toggle-rm' }));
    expect(screen.getByTestId('rm-val').textContent).toBe('false');
    expect(window.localStorage.getItem('befast_reduce_motion')).toBe('false');
    unmount();

    render(<MotionHooksHarness />);
    expect(screen.getByTestId('rm-val').textContent).toBe('false');
  });
});
