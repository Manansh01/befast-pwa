import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HelpCircle,
  Moon,
  PhoneCall,
  RotateCcw,
  Sun,
  Vibrate,
  X,
} from 'lucide-react';
import { BefastWizard } from './components/BefastWizard';
import { EmergencyHeader } from './components/EmergencyHeader';
import { HospitalFinder } from './components/HospitalFinder';
import { StrokePassportCard } from './components/StrokePassportCard';
import { I18N } from './data/i18n';
import type { RankedHospital } from './engine/hospitalRanker';
import {
  BEFAST_DOMAINS,
  DEFAULT_BEFAST_RESPONSES,
  type TriageOutcome,
} from './engine/triageEngine';
import type { BefastDomain, BefastResponses, Language } from './types/stroke';
import {
  isHapticsSupported,
  readStoredHapticsEnabled,
  vibrateEscalation,
  writeStoredHapticsEnabled,
} from './utils/haptics';
import { stopSpeech } from './utils/tts';

const LANGUAGE_STORAGE_KEY = 'befast_language';
const THEME_STORAGE_KEY = 'befast_theme';
const INSTALL_DISMISSED_KEY = 'befast_install_dismissed';
const OFFLINE_TOAST_SHOWN_KEY = 'befast_offline_toast_shown';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function readBooleanFlag(key: string): boolean {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      return window.localStorage.getItem(key) === 'true';
    }
  } catch {
    // Ignore storage failures.
  }
  return false;
}

function writeBooleanFlag(key: string): void {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      window.localStorage.setItem(key, 'true');
    }
  } catch {
    // Ignore storage failures.
  }
}

type ThemePreference = 'light' | 'dark';

function isValidLanguage(value: string | null): value is Language {
  return value === 'en' || value === 'hi' || value === 'mr';
}

function readStoredLanguage(): Language {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return 'en';
    }
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isValidLanguage(stored) ? stored : 'en';
  } catch {
    return 'en';
  }
}

function readInitialTheme(): ThemePreference {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') {
        return stored;
      }
    }
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Ignore storage/matchMedia failures.
  }
  return 'light';
}

function formatDomainList(
  domains: readonly BefastDomain[],
  language: Language,
): string {
  const copy = I18N[language];
  return domains.map((domain) => copy.befast[domain].title).join(', ');
}

export default function App() {
  const [language, setLanguage] = useState<Language>(readStoredLanguage);
  const [theme, setTheme] = useState<ThemePreference>(readInitialTheme);
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(
    readStoredHapticsEnabled,
  );
  const [hapticsSupported] = useState<boolean>(isHapticsSupported);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installDismissed, setInstallDismissed] = useState<boolean>(() =>
    readBooleanFlag(INSTALL_DISMISSED_KEY),
  );
  const [showOfflineToast, setShowOfflineToast] = useState<boolean>(false);
  const [responses, setResponses] = useState<BefastResponses>({
    ...DEFAULT_BEFAST_RESPONSES,
  });
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [outcome, setOutcome] = useState<TriageOutcome | null>(null);
  const [triageEpisodeId, setTriageEpisodeId] = useState<number>(1);
  const [topHospital, setTopHospital] = useState<RankedHospital | undefined>(
    undefined,
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');

  const escalateHeadingRef = useRef<HTMLHeadingElement>(null);
  const monitorHeadingRef = useRef<HTMLHeadingElement>(null);

  const copy = I18N[language];

  const handleLanguageChange = (nextLanguage: Language) => {
    stopSpeech();
    setLanguage(nextLanguage);
    try {
      if (typeof window !== 'undefined' && 'localStorage' in window) {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
      }
    } catch {
      // Ignore storage failures (private browsing / quota).
    }
  };

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next: ThemePreference = prev === 'dark' ? 'light' : 'dark';
      try {
        if (typeof window !== 'undefined' && 'localStorage' in window) {
          window.localStorage.setItem(THEME_STORAGE_KEY, next);
        }
      } catch {
        // Ignore storage failures.
      }
      return next;
    });
  };

  const handleToggleHaptics = () => {
    setHapticsEnabled((prev) => {
      const next = !prev;
      writeStoredHapticsEnabled(next);
      return next;
    });
  };

  const handleInstallClick = async () => {
    if (!installPromptEvent) {
      return;
    }
    try {
      await installPromptEvent.prompt();
      await installPromptEvent.userChoice;
    } catch {
      // Ignore prompt errors.
    } finally {
      setInstallPromptEvent(null);
      setInstallDismissed(true);
      writeBooleanFlag(INSTALL_DISMISSED_KEY);
    }
  };

  const handleDismissInstall = () => {
    setInstallDismissed(true);
    writeBooleanFlag(INSTALL_DISMISSED_KEY);
  };

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPromptEvent(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    };
  }, []);

  useEffect(() => {
    if (
      readBooleanFlag(OFFLINE_TOAST_SHOWN_KEY) ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
      return;
    }
    let disposed = false;
    let dismissTimer: number | null = null;
    void navigator.serviceWorker.ready
      .then(() => {
        if (disposed || readBooleanFlag(OFFLINE_TOAST_SHOWN_KEY)) {
          return;
        }
        writeBooleanFlag(OFFLINE_TOAST_SHOWN_KEY);
        setShowOfflineToast(true);
        dismissTimer = window.setTimeout(() => {
          setShowOfflineToast(false);
        }, 4000);
      })
      .catch(() => {});
    return () => {
      disposed = true;
      if (dismissTimer !== null) {
        window.clearTimeout(dismissTimer);
      }
    };
  }, []);

  useEffect(() => {
    try {
      document.documentElement.lang = language;
      document.title = I18N[language].documentTitle;
    } catch {
      // Ignore DOM metadata update issues.
    }
  }, [language]);

  useEffect(() => {
    try {
      document.documentElement.dataset.theme = theme;
    } catch {
      // Ignore DOM theme update issues.
    }
  }, [theme]);

  useEffect(() => {
    if (outcome?.severity === 'EMERGENCY_ESCALATE') {
      escalateHeadingRef.current?.focus({ preventScroll: true });
    } else if (outcome?.severity === 'LOW_SUSPICION_MONITOR') {
      monitorHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [outcome]);

  useEffect(() => {
    if (outcome !== null) {
      return;
    }

    let isDisposed = false;
    let wakeLockSentinel: WakeLockSentinel | null = null;

    const requestWakeLock = async () => {
      try {
        if (
          typeof navigator !== 'undefined' &&
          'wakeLock' in navigator &&
          navigator.wakeLock
        ) {
          const sentinel = await navigator.wakeLock.request('screen');
          if (isDisposed) {
            await sentinel.release();
          } else {
            wakeLockSentinel = sentinel;
          }
        }
      } catch {
        // Wake Lock is optional; fail silently on unsupported browsers or battery saver.
      }
    };

    void requestWakeLock();

    return () => {
      isDisposed = true;
      if (wakeLockSentinel) {
        void wakeLockSentinel.release().catch(() => {});
      }
    };
  }, [outcome]);

  const handleTopHospitalChange = useCallback(
    (hospital: RankedHospital | undefined) => {
      setTopHospital(hospital);
    },
    [],
  );

  const handleWizardStepChange = (nextStepIndex: number) => {
    setCurrentStepIndex(nextStepIndex);
    const bounded = Math.min(
      Math.max(0, nextStepIndex),
      BEFAST_DOMAINS.length - 1,
    );
    const domain = BEFAST_DOMAINS[bounded] ?? 'balance';
    const stepText = copy.wizard.stepIndicator
      .replace('{current}', String(bounded + 1))
      .replace('{total}', String(BEFAST_DOMAINS.length));
    setLiveAnnouncement(
      copy.wizard.stepAnnouncement
        .replace('{step}', stepText)
        .replace('{title}', copy.befast[domain].title),
    );
  };

  const handleOutcome = (nextOutcome: TriageOutcome) => {
    setOutcome(nextOutcome);
    if (nextOutcome.severity === 'EMERGENCY_ESCALATE') {
      vibrateEscalation(hapticsEnabled);
    }
    setLiveAnnouncement(
      nextOutcome.severity === 'EMERGENCY_ESCALATE'
        ? copy.handoff.escalateTitle
        : copy.handoff.monitorTitle,
    );
  };

  const handleStartOver = () => {
    stopSpeech();
    setResponses({ ...DEFAULT_BEFAST_RESPONSES });
    setCurrentStepIndex(0);
    setOutcome(null);
    setTriageEpisodeId((prev) => prev + 1);
    setTopHospital(undefined);
    const firstDomain = BEFAST_DOMAINS[0] ?? 'balance';
    const stepText = copy.wizard.stepIndicator
      .replace('{current}', '1')
      .replace('{total}', String(BEFAST_DOMAINS.length));
    setLiveAnnouncement(
      copy.wizard.stepAnnouncement
        .replace('{step}', stepText)
        .replace('{title}', copy.befast[firstDomain].title),
    );
  };

  const canShowInstallBanner =
    installPromptEvent !== null &&
    !installDismissed &&
    (currentStepIndex > 0 || outcome !== null);

  return (
    <div className="app-shell-enter min-h-dvh w-full overflow-x-clip bg-[var(--color-bg)] text-[var(--color-text)]">
      <div className="mx-auto w-full max-w-md flex flex-col">
        <div className="sticky top-0 z-30 w-full bg-[var(--color-surface)]">
          <EmergencyHeader
            language={language}
            onLanguageChange={handleLanguageChange}
          />
        </div>

        <main className="w-full px-4 pt-2.5 pb-6 flex flex-col gap-4">
          <div aria-live="polite" aria-atomic="true" className="sr-only">
            {liveAnnouncement}
          </div>

          {outcome === null && (
            <BefastWizard
              language={language}
              responses={responses}
              currentStepIndex={currentStepIndex}
              hapticsEnabled={hapticsEnabled}
              onUpdateResponses={setResponses}
              onStepChange={handleWizardStepChange}
              onOutcome={handleOutcome}
            />
          )}

          {outcome?.severity === 'EMERGENCY_ESCALATE' && (
            <section
              aria-labelledby="escalate-screen-heading"
              className="w-full flex flex-col gap-5"
            >
              <p className="text-[22px] font-bold leading-tight text-[var(--color-text)] m-0">
                {copy.appTitle}
              </p>

              {/* Red Hero Escalation Card */}
              <div className="rounded-[24px] border-2 border-[var(--color-emergency)] bg-[var(--color-emergency-soft)] shadow-[var(--shadow-elevated)] p-4 flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="h-8 w-8 text-[var(--color-emergency)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-1">
                    <h1
                      id="escalate-screen-heading"
                      ref={escalateHeadingRef}
                      tabIndex={-1}
                      className="text-[24px] font-bold leading-tight text-[var(--color-emergency-text)] m-0 focus:outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
                    >
                      {copy.handoff.escalateTitle}
                    </h1>
                    <p className="text-[20px] font-semibold leading-snug text-[var(--color-text)] m-0">
                      {copy.handoff.escalateSubtitle}
                    </p>
                  </div>
                </div>

                {/* Big Call 108 button first */}
                <a
                  href={outcome.ambulanceTelUri}
                  className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-3 rounded-2xl bg-[var(--color-emergency)] px-5 py-4 text-[22px] font-bold leading-tight text-[#FFFFFF] no-underline shadow-sm active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
                >
                  <PhoneCall className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>{copy.handoff.call108NowCta}</span>
                </a>

                <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3 text-[var(--color-text)] flex flex-col gap-2 text-[20px]">
                  <p className="m-0 font-semibold text-[var(--color-text)]">
                    {copy.handoff.reasonLabel}:{' '}
                    <span className="font-normal">
                      {outcome.reasonCode === 'POSITIVE_SIGN_DETECTED'
                        ? copy.handoff.reasonPositive
                        : copy.handoff.reasonUnsure}
                    </span>
                  </p>

                  {outcome.positiveSigns.length > 0 && (
                    <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-emergency)] bg-[var(--color-emergency-soft)] px-3 py-1.5 text-[var(--color-emergency-text)] font-semibold">
                      <AlertTriangle
                        className="h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {copy.passport.positiveSigns}:{' '}
                        <strong className="font-bold">
                          {formatDomainList(outcome.positiveSigns, language)}
                        </strong>
                      </span>
                    </div>
                  )}

                  {outcome.unsureSigns.length > 0 && (
                    <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-unsure)] bg-[var(--color-unsure-soft)] px-3 py-1.5 text-[var(--color-unsure-text)] font-semibold">
                      <HelpCircle
                        className="h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {copy.passport.unsureSigns}:{' '}
                        <strong className="font-bold">
                          {formatDomainList(outcome.unsureSigns, language)}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <HospitalFinder
                language={language}
                onTopHospitalChange={handleTopHospitalChange}
              />

              <StrokePassportCard
                key={triageEpisodeId}
                language={language}
                outcome={outcome}
                nearestHospital={topHospital}
                onAnnounce={setLiveAnnouncement}
              />

              <button
                type="button"
                onClick={handleStartOver}
                className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4 text-[22px] font-bold leading-tight text-[var(--color-text)] shadow-[var(--shadow-card)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
              >
                <RotateCcw className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>{copy.handoff.startOverCta}</span>
              </button>
            </section>
          )}

          {outcome?.severity === 'LOW_SUSPICION_MONITOR' && (
            <section
              aria-labelledby="monitor-screen-heading"
              className="w-full flex flex-col gap-4"
            >
              <p className="text-[22px] font-bold leading-tight text-[var(--color-text)] m-0">
                {copy.appTitle}
              </p>

              <div className="rounded-[24px] border-2 border-[var(--color-calm)] bg-[var(--color-calm-soft)] shadow-[var(--shadow-card)] p-4 flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="h-8 w-8 text-[var(--color-calm)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-1">
                    <h1
                      id="monitor-screen-heading"
                      ref={monitorHeadingRef}
                      tabIndex={-1}
                      className="text-[24px] font-bold leading-tight text-[var(--color-calm-text)] m-0 focus:outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
                    >
                      {copy.handoff.monitorTitle}
                    </h1>
                    <p className="text-[20px] font-normal leading-relaxed text-[var(--color-text)] m-0">
                      {copy.handoff.monitorBody}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[var(--color-emergency)] bg-[var(--color-emergency-soft)] p-3 flex items-start gap-2.5 text-[20px] font-bold text-[var(--color-emergency-text)]">
                  <AlertTriangle
                    className="h-6 w-6 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{copy.emergencyBanner}</span>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <a
                  href={outcome.ambulanceTelUri}
                  className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-3 rounded-2xl bg-[var(--color-emergency)] px-5 py-4 text-[22px] font-bold leading-tight text-[#FFFFFF] no-underline shadow-sm active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
                >
                  <PhoneCall className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>{copy.call108Cta}</span>
                </a>

                <button
                  type="button"
                  onClick={handleStartOver}
                  className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4 text-[22px] font-bold leading-tight text-[var(--color-text)] shadow-[var(--shadow-card)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
                >
                  <RotateCcw className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>{copy.handoff.startOverCta}</span>
                </button>
              </div>
            </section>
          )}

          {canShowInstallBanner && (
            <aside
              aria-label={copy.pwa.installCta}
              className="rounded-[20px] border-2 border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)] p-4 flex flex-col gap-3"
            >
              <p className="text-[20px] font-semibold text-[var(--color-text)] m-0">
                {copy.pwa.installBannerText}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    void handleInstallClick();
                  }}
                  className="flex-1 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-text)] px-4 py-2 text-[20px] font-bold text-[var(--color-surface)] cursor-pointer active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
                >
                  <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{copy.pwa.installCta}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissInstall}
                  className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
                >
                  <X className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{copy.pwa.dismissCta}</span>
                </button>
              </div>
            </aside>
          )}

          {showOfflineToast && (
            <div
              role="status"
              className="rounded-2xl border-2 border-[var(--color-calm)] bg-[var(--color-calm-soft)] px-4 py-3 flex items-center justify-between gap-3 text-[20px] font-semibold text-[var(--color-calm-text)] shadow-[var(--shadow-card)]"
            >
              <span>{copy.pwa.offlineReadyToast}</span>
              <button
                type="button"
                aria-label={copy.pwa.dismissCta}
                onClick={() => setShowOfflineToast(false)}
                className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl border border-[var(--color-calm)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-bold text-[var(--color-calm-text)] cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
              >
                <X className="h-5 w-5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="pt-2 flex flex-wrap justify-end gap-3">
            {hapticsSupported && (
              <button
                type="button"
                onClick={handleToggleHaptics}
                aria-pressed={hapticsEnabled}
                className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
              >
                <Vibrate className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {hapticsEnabled
                    ? copy.theme.hapticsOn
                    : copy.theme.hapticsOff}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-pressed={theme === 'dark'}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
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
        </main>
      </div>
    </div>
  );
}
