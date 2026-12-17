import { HAPTIC_PATTERNS } from '../constants/app';

export const CPR_BPM = 110;
export const CPR_INTERVAL_MS = 60_000 / CPR_BPM; // ~545.45 ms per compression

interface WindowWithWebAudio extends Window {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

function createAudioContextSafe(): AudioContext | null {
  try {
    if (typeof window === 'undefined') {
      return null;
    }
    const win = window as WindowWithWebAudio;
    const Ctor = win.AudioContext ?? win.webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    return new Ctor();
  } catch {
    return null;
  }
}

function playSynthPulse(ctx: AudioContext, accentBeat: boolean): void {
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accentBeat ? 920 : 680, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(
      accentBeat ? 0.32 : 0.22,
      now + 0.008,
    );
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  } catch {
    // Silent fallback when audio autoplay policy or device blocks output.
  }
}

export interface MetronomeController {
  start: () => void;
  stop: () => void;
  dispose: () => void;
  setSoundEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
}

/**
 * Pure Web Audio + Vibration API 110 BPM CPR metronome controller.
 * Zero pre-recorded MP3 files; degrades silently to visual pulse when audio is locked.
 */
export function createCprMetronome(options: {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  onBeat: (beatCount: number) => void;
}): MetronomeController {
  let ctx: AudioContext | null = null;
  let timerId: number | null = null;
  let beatCount = 0;
  let soundOn = options.soundEnabled;
  let hapticsOn = options.hapticsEnabled;

  const fireBeat = () => {
    beatCount += 1;
    const isAccent = beatCount % 30 === 1;
    if (soundOn) {
      if (!ctx) {
        ctx = createAudioContextSafe();
      }
      if (ctx) {
        playSynthPulse(ctx, isAccent);
      }
    }
    if (hapticsOn) {
      try {
        if (
          typeof navigator !== 'undefined' &&
          typeof navigator.vibrate === 'function'
        ) {
          navigator.vibrate(
            isAccent
              ? HAPTIC_PATTERNS.holdTickMs + 10
              : HAPTIC_PATTERNS.holdTickMs,
          );
        }
      } catch {
        // Ignore blocked vibrate calls.
      }
    }
    options.onBeat(beatCount);
  };

  const stop = () => {
    if (timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  const start = () => {
    stop();
    beatCount = 0;
    fireBeat();
    if (typeof window !== 'undefined') {
      timerId = window.setInterval(fireBeat, CPR_INTERVAL_MS);
    }
  };

  const dispose = () => {
    stop();
    if (ctx) {
      const target = ctx;
      ctx = null;
      try {
        void target.close().catch(() => {});
      } catch {
        // Ignore AudioContext close error.
      }
    }
  };

  return {
    start,
    stop,
    dispose,
    setSoundEnabled: (enabled: boolean) => {
      soundOn = enabled;
    },
    setHapticsEnabled: (enabled: boolean) => {
      hapticsOn = enabled;
    },
  };
}
