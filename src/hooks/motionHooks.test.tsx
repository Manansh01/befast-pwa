// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandLogo } from '../components/brand/BrandLogo';
import { IntroSplash } from '../components/IntroSplash';
import { PreferencesSheet } from '../components/PreferencesSheet';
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

describe('BrandLogo, IntroSplash, PreferencesSheet, useReducedMotionPref, and useViewTransition', () => {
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

  it('renders BrandLogo across icon, mono, wordmark, and primary variants cleanly', () => {
    const { rerender, container } = render(
      <BrandLogo variant="icon" size="lg" />,
    );
    expect(container.querySelector('svg')).not.toBeNull();

    rerender(<BrandLogo variant="mono" size="sm" />);
    expect(container.querySelector('svg')).not.toBeNull();

    rerender(<BrandLogo variant="wordmark" subtitle="स्ट्रोक जांच" />);
    expect(screen.getByText('BE-FAST')).toBeTruthy();
    expect(screen.getByText('स्ट्रोक जांच')).toBeTruthy();

    rerender(<BrandLogo variant="primary" size="md" animated />);
    expect(container.querySelector('.animate-lifeline-draw')).not.toBeNull();
  });

  it('auto-fades IntroSplash after 1050ms + 200ms exit delay', () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    render(<IntroSplash language="en" onComplete={onComplete} />);

    act(() => {
      vi.advanceTimersByTime(1050);
    });
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('traps Tab focus and handles Escape inside PreferencesSheet', () => {
    const onClose = vi.fn();
    render(
      <PreferencesSheet
        language="en"
        theme="light"
        hapticsEnabled={true}
        hapticsSupported={true}
        reducedMotion={false}
        showHomeGuide={false}
        onClose={onClose}
        onToggleTheme={vi.fn()}
        onToggleHaptics={vi.fn()}
        onToggleReducedMotion={vi.fn()}
        onToggleHomeGuide={vi.fn()}
      />,
    );

    const buttons = screen.getAllByRole('button');
    const first = buttons[0]!;
    const last = buttons[buttons.length - 1]!;
    expect(document.activeElement).toBe(first);

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: false });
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
