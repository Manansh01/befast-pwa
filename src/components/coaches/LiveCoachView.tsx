import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Baby,
  CheckCircle2,
  Clock,
  MapPin,
  Pause,
  PhoneCall,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AMBULANCE_TEL_URI } from '../../constants/app';
import { I18N } from '../../data/i18n';
import { TRIAGE_UI_COPY } from '../../data/triageContent';
import type { AgeGroup, CoachMode } from '../../types/emergency';
import type { Language } from '../../types/stroke';
import {
  createCprMetronome,
  type MetronomeController,
} from '../../utils/metronome';
import { speakPrompt, stopSpeech } from '../../utils/tts';

export interface LiveCoachViewProps {
  coachMode: Exclude<CoachMode, 'none'>;
  language: Language;
  ageGroup: AgeGroup;
  hapticsEnabled: boolean;
  tourniquetAppliedIso: string | null;
  onChangeAgeGroup: (next: AgeGroup) => void;
  onSwitchCoach: (next: Exclude<CoachMode, 'none'>) => void;
  onRecordTourniquet: () => void;
  onOpenErs: () => void;
  onViewEscalation: () => void;
}

function formatMmSs(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatTimeStampShort(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso.slice(11, 19);
  }
}

/**
 * Live tactile bystander coach supporting 110 BPM CPR (Adult & Infant),
 * Choking relief (Adult Heimlich vs Infant back-blows + chest thrusts), and
 * Severe Bleeding / Tourniquet stopwatch timing with zero pre-recorded MP3 files.
 */
export function LiveCoachView({
  coachMode,
  language,
  ageGroup,
  hapticsEnabled,
  tourniquetAppliedIso,
  onChangeAgeGroup,
  onSwitchCoach,
  onRecordTourniquet,
  onOpenErs,
  onViewEscalation,
}: LiveCoachViewProps) {
  const ui = TRIAGE_UI_COPY[language];
  const commonCopy = I18N[language];
  const coachCopy = ui.coach;
  const activeCopy = coachCopy.modes[coachMode];

  const isCpr = coachMode === 'cpr_adult' || coachMode === 'cpr_infant';
  const isChoking =
    coachMode === 'choking_adult' || coachMode === 'choking_infant';
  const isBleeding = coachMode === 'bleeding_tourniquet';

  const [beatRunning, setBeatRunning] = useState(isCpr);
  const [beatCount, setBeatCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const metronomeRef = useRef<MetronomeController | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [coachMode]);

  useEffect(() => {
    if (!isCpr) {
      metronomeRef.current?.dispose();
      metronomeRef.current = null;
      return;
    }

    const controller = createCprMetronome({
      soundEnabled,
      hapticsEnabled,
      onBeat: (count) => setBeatCount(count),
    });
    metronomeRef.current = controller;

    if (beatRunning) {
      controller.start();
    }

    return () => {
      controller.dispose();
      metronomeRef.current = null;
    };
    // Intentionally reset metronome lifecycle on mode/start state changes only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCpr, beatRunning, coachMode]);

  useEffect(() => {
    metronomeRef.current?.setSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    metronomeRef.current?.setHapticsEnabled(hapticsEnabled);
  }, [hapticsEnabled]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const handleToggleAge = (nextAge: AgeGroup) => {
    onChangeAgeGroup(nextAge);
    if (isCpr) {
      onSwitchCoach(nextAge === 'infant_under_1' ? 'cpr_infant' : 'cpr_adult');
    } else if (isChoking) {
      onSwitchCoach(
        nextAge === 'infant_under_1' ? 'choking_infant' : 'choking_adult',
      );
    }
  };

  const handleReadCoachAloud = () => {
    const narration = [
      activeCopy.title,
      activeCopy.depthGuide,
      ...activeCopy.steps,
      activeCopy.stopWarning,
    ].join('. ');
    speakPrompt(narration, language);
  };

  const beatPulseActive = beatCount % 2 === 1;

  return (
    <section
      aria-labelledby="live-coach-heading"
      className="animate-step-enter w-full flex flex-col gap-3.5"
    >
      {/* Header + Age Safety Switcher */}
      <div className="clinical-card p-3.5 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <span className="self-start rounded-full bg-[var(--tint-crimson-bg)] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-emergency-text)]">
              {activeCopy.badge}
            </span>
            <h1
              id="live-coach-heading"
              className="m-0 text-[20px] font-extrabold leading-tight text-[var(--text-primary)]"
            >
              {activeCopy.title}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleReadCoachAloud}
            aria-label={commonCopy.wizard.listenCta}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[var(--text-primary)] cursor-pointer"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {(isCpr || isChoking) && (
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
              {coachCopy.ageSwitchHint}
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={ageGroup === 'adult_child'}
                onClick={() => handleToggleAge('adult_child')}
                className={`min-h-[48px] rounded-2xl border px-3 py-2 text-[14px] font-bold cursor-pointer ${
                  ageGroup === 'adult_child'
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                }`}
              >
                {ui.contextBar.adultChild}
              </button>
              <button
                type="button"
                aria-pressed={ageGroup === 'infant_under_1'}
                onClick={() => handleToggleAge('infant_under_1')}
                className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-[14px] font-bold cursor-pointer ${
                  ageGroup === 'infant_under_1'
                    ? 'border-[var(--accent-amber)] bg-[var(--color-unsure-soft)] text-[var(--color-unsure-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                }`}
              >
                <Baby className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{ui.contextBar.infantUnder1}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Interactive 110 BPM CPR Telemetry Ring */}
      {isCpr && (
        <div className="clinical-card p-3.5 flex flex-col items-center gap-3">
          <div
            aria-live="off"
            className={`h-[116px] w-[116px] rounded-full border-4 flex flex-col items-center justify-center gap-0.5 transition-transform duration-150 ${
              beatRunning && beatPulseActive
                ? 'scale-[1.05] border-[var(--accent-crimson)] bg-[var(--tint-crimson-bg)]'
                : 'scale-100 border-[var(--accent-crimson)]/45 bg-[var(--bg-canvas)]'
            }`}
          >
            <span className="font-mono-telemetry text-[11px] font-bold uppercase tracking-widest text-[var(--color-emergency-text)]">
              110 BPM
            </span>
            <span className="font-mono-telemetry text-[30px] font-extrabold leading-none text-[var(--text-primary)]">
              {beatCount}
            </span>
            <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
              {coachCopy.beatsLabel}
            </span>
          </div>

          <p className="m-0 text-center text-[15px] font-bold text-[var(--text-primary)]">
            {ageGroup === 'infant_under_1'
              ? coachCopy.cyclePromptInfant
              : coachCopy.cyclePromptAdult}
          </p>

          <div className="w-full grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-pressed={soundEnabled}
              className={`min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-[15px] font-bold cursor-pointer ${
                soundEnabled
                  ? 'border-[var(--accent-emerald)] bg-[var(--tint-teal-bg)] text-[var(--tint-teal-fg)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {soundEnabled ? coachCopy.soundOn : coachCopy.soundOff}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setBeatRunning((prev) => !prev)}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[15px] font-bold text-[var(--text-primary)] cursor-pointer"
            >
              {beatRunning ? (
                <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {beatRunning ? coachCopy.pauseBeat : coachCopy.resumeBeat}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Bleeding Tourniquet Stopwatch & Logger */}
      {isBleeding && (
        <div className="clinical-card p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-[15px] font-bold text-[var(--text-primary)]">
              <Clock
                className="h-5 w-5 text-[var(--accent-crimson)]"
                aria-hidden="true"
              />
              <span>{coachCopy.tqTitle}</span>
            </span>
            <span className="font-mono-telemetry text-[20px] font-extrabold text-[var(--color-emergency-text)]">
              {formatMmSs(elapsedSec)}
            </span>
          </div>

          <button
            type="button"
            onClick={onRecordTourniquet}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--text-primary)] px-4 py-2.5 text-[16px] font-bold text-[var(--bg-surface)] cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {tourniquetAppliedIso
                ? `${coachCopy.tqRecordedAt}: ${formatTimeStampShort(tourniquetAppliedIso)}`
                : coachCopy.tqRecordCta}
            </span>
          </button>
        </div>
      )}

      {/* Step-by-Step Guide Card */}
      <div className="clinical-card p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[14px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {activeCopy.targetRateLabel}
          </span>
          <span className="font-mono-telemetry text-[14px] font-bold text-[var(--text-secondary)]">
            {coachCopy.elapsedLabel}: {formatMmSs(elapsedSec)}
          </span>
        </div>

        <p className="m-0 text-[16px] font-bold leading-snug text-[var(--text-primary)]">
          {activeCopy.depthGuide}
        </p>

        <ol className="m-0 pl-5 flex flex-col gap-2 text-[16px] font-medium leading-snug text-[var(--text-primary)]">
          {activeCopy.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>

        {isChoking && activeCopy.becomeUnresponsiveCta && (
          <button
            type="button"
            onClick={() =>
              onSwitchCoach(
                ageGroup === 'infant_under_1' ? 'cpr_infant' : 'cpr_adult',
              )
            }
            className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--accent-crimson)]/45 bg-[var(--tint-crimson-bg)] px-4 py-2.5 text-[16px] font-extrabold text-[var(--color-emergency-text)] cursor-pointer"
          >
            <Activity className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{activeCopy.becomeUnresponsiveCta}</span>
          </button>
        )}
      </div>

      {/* Mandatory STOP — DO NOT Card */}
      <div
        role="note"
        className="rounded-2xl border border-[var(--accent-crimson)]/45 bg-[var(--tint-crimson-bg)] p-4 flex items-start gap-2.5"
      >
        <AlertTriangle
          className="h-5 w-5 shrink-0 text-[var(--accent-crimson)] mt-0.5"
          aria-hidden="true"
        />
        <p className="m-0 text-[16px] font-bold leading-snug text-[var(--color-emergency-text)]">
          {activeCopy.stopWarning}
        </p>
      </div>

      {/* Primary Unobstructed Actions */}
      <a
        href={AMBULANCE_TEL_URI}
        className="w-full min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent-crimson)] px-5 py-3 text-[20px] font-extrabold text-white no-underline shadow-[var(--shadow-card)]"
      >
        <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>{commonCopy.call108Cta}</span>
      </a>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenErs}
          className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[14px] font-bold text-[var(--text-primary)] cursor-pointer"
        >
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{coachCopy.findCapableErsCta}</span>
        </button>

        <button
          type="button"
          onClick={onViewEscalation}
          className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[14px] font-bold text-[var(--text-primary)] cursor-pointer"
        >
          <span>{coachCopy.backToTriage}</span>
        </button>
      </div>
    </section>
  );
}
