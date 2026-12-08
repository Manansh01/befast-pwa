import { useEffect, useRef } from 'react';
import { BookOpen, Moon, Sun, Vibrate, X } from 'lucide-react';
import { I18N } from '../data/i18n';
import type { Language } from '../types/stroke';
import type { ThemePreference } from './AppStatusBanners';
import { ReduceMotionToggle } from './ReduceMotionToggle';

interface PreferencesSheetProps {
  language: Language;
  theme: ThemePreference;
  hapticsEnabled: boolean;
  hapticsSupported: boolean;
  reducedMotion: boolean;
  showHomeGuide: boolean;
  onClose: () => void;
  onToggleTheme: () => void;
  onToggleHaptics: () => void;
  onToggleReducedMotion: () => void;
  onToggleHomeGuide: () => void;
}

/**
 * Unified Preferences bottom sheet housing Appearance, Reduced Motion, Haptics,
 * and Calm Home navigation without cluttering primary triage or handoff flows.
 */
export function PreferencesSheet({
  language,
  theme,
  hapticsEnabled,
  hapticsSupported,
  reducedMotion,
  showHomeGuide,
  onClose,
  onToggleTheme,
  onToggleHaptics,
  onToggleReducedMotion,
  onToggleHomeGuide,
}: PreferencesSheetProps) {
  const copy = I18N[language];
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) {
          return;
        }
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const handleGuideAction = () => {
    onToggleHomeGuide();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs p-3">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-transparent"
      />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="preferences-sheet-title"
        className="relative z-10 animate-sheet-up w-full max-w-md rounded-[24px] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-elevated)] flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="preferences-sheet-title"
            className="text-[22px] font-bold text-[var(--color-text)] m-0"
          >
            {copy.theme.preferencesTitle}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label={copy.theme.preferencesClose}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-full bg-[var(--color-surface-muted)] px-3.5 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
          >
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {/* Appearance */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--color-surface-muted)] px-3.5 py-2.5">
            <span className="text-[20px] font-semibold text-[var(--color-text)]">
              {copy.theme.appearanceLabel}
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-pressed={theme === 'dark'}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
            >
              {theme === 'dark' ? (
                <Sun className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {theme === 'dark' ? copy.theme.toLight : copy.theme.toDark}
              </span>
            </button>
          </div>

          {/* Animations / Reduce Motion */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--color-surface-muted)] px-3.5 py-2.5">
            <span className="text-[20px] font-semibold text-[var(--color-text)]">
              {copy.theme.motionLabel}
            </span>
            <ReduceMotionToggle
              language={language}
              reducedMotion={reducedMotion}
              onToggle={onToggleReducedMotion}
            />
          </div>

          {/* Haptics */}
          {hapticsSupported && (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--color-surface-muted)] px-3.5 py-2.5">
              <span className="text-[20px] font-semibold text-[var(--color-text)]">
                {copy.theme.hapticsLabel}
              </span>
              <button
                type="button"
                onClick={onToggleHaptics}
                aria-pressed={hapticsEnabled}
                className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
              >
                <Vibrate className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {hapticsEnabled
                    ? copy.theme.hapticsOn
                    : copy.theme.hapticsOff}
                </span>
              </button>
            </div>
          )}

          {/* Calm Home / BE-FAST Guide */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--color-surface-muted)] px-3.5 py-2.5">
            <span className="text-[20px] font-semibold text-[var(--color-text)]">
              {copy.theme.guideSectionLabel}
            </span>
            <button
              type="button"
              onClick={handleGuideAction}
              aria-pressed={showHomeGuide}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
            >
              <BookOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {showHomeGuide ? copy.theme.guideClose : copy.theme.guideOpen}
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
