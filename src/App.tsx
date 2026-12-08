import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { MapPin, QrCode, RotateCcw } from 'lucide-react';
import {
  AppStatusBanners,
  type ThemePreference,
} from './components/AppStatusBanners';
import { BefastWizard } from './components/BefastWizard';
import { EmergencyHeader } from './components/EmergencyHeader';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EscalationHero } from './components/EscalationHero';
import { HospitalFinder } from './components/HospitalFinder';
import { HomeScreen } from './components/HomeScreen';
import { IntroSplash } from './components/IntroSplash';
import { MonitorView } from './components/MonitorView';

const LazyStrokePassportCard = lazy(() =>
  import('./components/StrokePassportCard').then((module) => ({
    default: module.StrokePassportCard,
  })),
);
import { STORAGE_KEYS } from './constants/app';
import { I18N } from './data/i18n';
import type { RankedHospital } from './engine/hospitalRanker';
import {
  BEFAST_DOMAINS,
  DEFAULT_BEFAST_RESPONSES,
  type TriageOutcome,
} from './engine/triageEngine';
import { usePwaLifecycle } from './hooks/usePwaLifecycle';
import { useWakeLock } from './hooks/useWakeLock';
import { useReducedMotionPref } from './hooks/useReducedMotionPref';
import { useViewTransition } from './hooks/viewTransition';
import type { BefastResponses, Language } from './types/stroke';
import {
  isHapticsSupported,
  readStoredHapticsEnabled,
  vibrateEscalation,
  writeStoredHapticsEnabled,
} from './utils/haptics';
import { readStorageItem, writeStorageItem } from './utils/storage';
import { stopSpeech } from './utils/tts';

function isValidLanguage(value: string | null): value is Language {
  return value === 'en' || value === 'hi' || value === 'mr';
}

function readStoredLanguage(): Language {
  const stored = readStorageItem(STORAGE_KEYS.language);
  return isValidLanguage(stored) ? stored : 'en';
}

function readInitialTheme(): ThemePreference {
  const stored = readStorageItem(STORAGE_KEYS.theme);
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Some embedded webviews throw on matchMedia; default safely to light theme.
  }
  return 'light';
}

function formatStepAnnouncement(stepIndex: number, language: Language): string {
  const copy = I18N[language];
  const bounded = Math.min(Math.max(0, stepIndex), BEFAST_DOMAINS.length - 1);
  const domain = BEFAST_DOMAINS[bounded] ?? 'balance';
  const stepText = copy.wizard.stepIndicator
    .replace('{current}', String(bounded + 1))
    .replace('{total}', String(BEFAST_DOMAINS.length));
  return copy.wizard.stepAnnouncement
    .replace('{step}', stepText)
    .replace('{title}', copy.befast[domain].title);
}

/**
 * Root application shell managing triage episode state, document metadata,
 * mounted aria-live announcements, and emergency escalation routing.
 */
export default function App() {
  const [language, setLanguage] = useState<Language>(readStoredLanguage);
  const [theme, setTheme] = useState<ThemePreference>(readInitialTheme);
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(
    readStoredHapticsEnabled,
  );
  const [hapticsSupported] = useState<boolean>(isHapticsSupported);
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
  const { reducedMotion, toggle: handleToggleReducedMotion } =
    useReducedMotionPref();
  const [showIntro, setShowIntro] = useState<boolean>(() => !reducedMotion);
  const [showHomeGuide, setShowHomeGuide] = useState<boolean>(true);
  const [wizardFocusTrigger, setWizardFocusTrigger] = useState<number>(0);

  const escalateHeadingRef = useRef<HTMLHeadingElement>(null);
  const monitorHeadingRef = useRef<HTMLHeadingElement>(null);

  const copy = I18N[language];
  const pwa = usePwaLifecycle(
    !showIntro && !showHomeGuide && (currentStepIndex > 0 || outcome !== null),
    !showIntro,
  );
  useWakeLock(outcome === null);

  useEffect(() => {
    try {
      document.documentElement.lang = language;
      document.title = I18N[language].documentTitle;
    } catch {
      // Ignore DOM metadata update issues in restricted test environments.
    }
  }, [language]);

  useEffect(() => {
    try {
      document.documentElement.dataset.theme = theme;
    } catch {
      // Ignore DOM dataset issues in restricted test environments.
    }
  }, [theme]);

  const { startTransition } = useViewTransition(reducedMotion);

  useEffect(() => {
    if (outcome?.severity === 'EMERGENCY_ESCALATE') {
      escalateHeadingRef.current?.focus({ preventScroll: true });
    } else if (outcome?.severity === 'LOW_SUSPICION_MONITOR') {
      monitorHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [outcome]);

  const handleLanguageChange = useCallback((nextLanguage: Language) => {
    stopSpeech();
    setLanguage(nextLanguage);
    writeStorageItem(STORAGE_KEYS.language, nextLanguage);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemePreference = prev === 'dark' ? 'light' : 'dark';
      writeStorageItem(STORAGE_KEYS.theme, next);
      return next;
    });
  }, []);

  const handleToggleHaptics = useCallback(() => {
    setHapticsEnabled((prev) => {
      const next = !prev;
      writeStoredHapticsEnabled(next);
      return next;
    });
  }, []);

  const handleTopHospitalChange = useCallback(
    (hospital: RankedHospital | undefined) => {
      setTopHospital(hospital);
    },
    [],
  );

  const handleWizardStepChange = (nextStepIndex: number) => {
    startTransition(() => {
      setCurrentStepIndex(nextStepIndex);
      setLiveAnnouncement(formatStepAnnouncement(nextStepIndex, language));
    });
  };

  const handleOutcome = (nextOutcome: TriageOutcome) => {
    startTransition(() => {
      setOutcome(nextOutcome);
      if (nextOutcome.severity === 'EMERGENCY_ESCALATE') {
        vibrateEscalation(hapticsEnabled);
      }
    });
    setLiveAnnouncement(
      nextOutcome.severity === 'EMERGENCY_ESCALATE'
        ? copy.handoff.escalateTitle
        : copy.handoff.monitorTitle,
    );
  };

  const handleCompleteIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  const handleStartCheck = useCallback(() => {
    startTransition(() => {
      setShowHomeGuide(false);
      setWizardFocusTrigger((prev) => prev + 1);
      setLiveAnnouncement(formatStepAnnouncement(currentStepIndex, language));
    });
  }, [currentStepIndex, language, startTransition]);

  const handleStartOver = useCallback(() => {
    stopSpeech();
    startTransition(() => {
      setShowIntro(false);
      setShowHomeGuide(false);
      setWizardFocusTrigger((prev) => prev + 1);
      setResponses({ ...DEFAULT_BEFAST_RESPONSES });
      setCurrentStepIndex(0);
      setOutcome(null);
      setTriageEpisodeId((prev) => prev + 1);
      setTopHospital(undefined);
      setLiveAnnouncement(formatStepAnnouncement(0, language));
    });
  }, [language, startTransition]);

  const handleToggleHomeGuide = useCallback(() => {
    startTransition(() => {
      const next = !showHomeGuide;
      setShowHomeGuide(next);
      if (!next) {
        setWizardFocusTrigger((prev) => prev + 1);
      }
    });
  }, [showHomeGuide, startTransition]);

  return (
    <div className="app-shell-enter min-h-dvh w-full overflow-x-clip bg-[var(--color-bg)] text-[var(--color-text)]">
      <div className="mx-auto w-full max-w-md flex flex-col">
        <div className="sticky top-0 z-30 w-full">
          <EmergencyHeader
            language={language}
            onLanguageChange={handleLanguageChange}
          />
        </div>

        <main className="w-full px-4 pt-3 pb-6 flex flex-col gap-4">
          <div aria-live="polite" aria-atomic="true" className="sr-only">
            {liveAnnouncement}
          </div>

          <ErrorBoundary language={language} onReset={handleStartOver}>
            {showIntro && (
              <IntroSplash
                language={language}
                onComplete={handleCompleteIntro}
              />
            )}

            {!showIntro && showHomeGuide && (
              <HomeScreen
                language={language}
                pausedStepIndex={outcome === null ? currentStepIndex : 0}
                onStartCheck={handleStartCheck}
                onStartFresh={handleStartOver}
              />
            )}

            {!showIntro && !showHomeGuide && outcome === null && (
              <BefastWizard
                language={language}
                responses={responses}
                currentStepIndex={currentStepIndex}
                hapticsEnabled={hapticsEnabled}
                focusTrigger={wizardFocusTrigger}
                onUpdateResponses={setResponses}
                onStepChange={handleWizardStepChange}
                onOutcome={handleOutcome}
              />
            )}

            {!showIntro &&
              !showHomeGuide &&
              outcome?.severity === 'EMERGENCY_ESCALATE' && (
                <section
                  aria-labelledby="escalate-screen-heading"
                  className="w-full flex flex-col gap-5"
                >
                  <p className="text-[22px] font-bold leading-tight text-[var(--color-text)] m-0">
                    {copy.appTitle}
                  </p>

                  <EscalationHero
                    language={language}
                    outcome={outcome}
                    headingRef={escalateHeadingRef}
                  />

                  <div className="flex flex-wrap gap-3">
                    <a
                      href="#hospital-finder-heading"
                      className="flex-1 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-bold text-[var(--color-text)] no-underline shadow-[var(--shadow-card)] transition-colors hover:border-[var(--color-border)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
                    >
                      <MapPin className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>{copy.escalation.jumpHospitals}</span>
                    </a>
                    <a
                      href="#stroke-passport-heading"
                      className="flex-1 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-brand-soft)] px-3 py-2 text-[20px] font-bold text-[var(--color-brand-text)] no-underline shadow-[var(--shadow-card)] transition-colors hover:border-[var(--color-brand)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
                    >
                      <QrCode className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>{copy.escalation.jumpPassport}</span>
                    </a>
                  </div>

                  <HospitalFinder
                    language={language}
                    onTopHospitalChange={handleTopHospitalChange}
                  />

                  <Suspense
                    fallback={
                      <div
                        aria-hidden="true"
                        className="min-h-[360px] w-full rounded-[20px] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 animate-pulse motion-reduce:animate-none"
                      />
                    }
                  >
                    <LazyStrokePassportCard
                      key={triageEpisodeId}
                      language={language}
                      outcome={outcome}
                      nearestHospital={topHospital}
                      onAnnounce={setLiveAnnouncement}
                    />
                  </Suspense>

                  <button
                    type="button"
                    onClick={handleStartOver}
                    className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4 text-[22px] font-bold leading-tight text-[var(--color-text)] shadow-[var(--shadow-card)] cursor-pointer transition-colors hover:border-[var(--color-border)] active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
                  >
                    <RotateCcw
                      className="h-6 w-6 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{copy.handoff.startOverCta}</span>
                  </button>
                </section>
              )}

            {!showIntro &&
              !showHomeGuide &&
              outcome?.severity === 'LOW_SUSPICION_MONITOR' && (
                <MonitorView
                  language={language}
                  outcome={outcome}
                  headingRef={monitorHeadingRef}
                  onStartOver={handleStartOver}
                />
              )}
          </ErrorBoundary>

          {!showIntro && (
            <AppStatusBanners
              language={language}
              theme={theme}
              hapticsEnabled={hapticsEnabled}
              hapticsSupported={hapticsSupported}
              reducedMotion={reducedMotion}
              showHomeGuide={showHomeGuide}
              canShowInstallBanner={pwa.canShowInstallBanner}
              showOfflineToast={pwa.showOfflineToast}
              onInstall={pwa.triggerInstall}
              onDismissInstall={pwa.dismissInstall}
              onDismissOfflineToast={pwa.dismissOfflineToast}
              onToggleHaptics={handleToggleHaptics}
              onToggleTheme={handleToggleTheme}
              onToggleReducedMotion={handleToggleReducedMotion}
              onToggleHomeGuide={handleToggleHomeGuide}
            />
          )}
        </main>
      </div>
    </div>
  );
}
