import type { Language } from '../types/stroke';

export type TtsActualLanguage = Language | 'other';
export type TtsAvailabilityStatus = 'ready' | 'unsupported' | 'no_voices';

export interface TtsVoiceResolution {
  status: TtsAvailabilityStatus;
  voice: SpeechSynthesisVoice | null;
  requestedLang: Language;
  actualLang: TtsActualLanguage | null;
  isFallback: boolean;
}

const LANG_LOCALE_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

const PROSODY_MAP: Record<
  Language,
  { rate: number; pitch: number; volume: number }
> = {
  en: { rate: 0.92, pitch: 1.02, volume: 1.0 },
  hi: { rate: 0.9, pitch: 1.02, volume: 1.0 },
  mr: { rate: 0.88, pitch: 1.0, volume: 1.0 },
};

const PREFERRED_VOICE_KEYWORDS = [
  'natural',
  'neural',
  'google',
  'microsoft',
] as const;

const DEFAULT_VOICES_TIMEOUT_MS = 1000;

const resolvedVoiceCache = new Map<Language, TtsVoiceResolution>();

export function clearTtsVoiceCache(): void {
  resolvedVoiceCache.clear();
}

function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function readVoicesSafe(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) {
    return [];
  }
  try {
    const voices = window.speechSynthesis.getVoices();
    return Array.isArray(voices) ? voices : [];
  } catch {
    return [];
  }
}

function normalizeLangTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/_/g, '-');
}

function inferActualLanguage(voiceLang: string): TtsActualLanguage {
  const normalized = normalizeLangTag(voiceLang);
  if (normalized === 'mr' || normalized.startsWith('mr-')) {
    return 'mr';
  }
  if (normalized === 'hi' || normalized.startsWith('hi-')) {
    return 'hi';
  }
  if (normalized === 'en' || normalized.startsWith('en-')) {
    return 'en';
  }
  return 'other';
}

function scoreVoiceQuality(voice: SpeechSynthesisVoice): number {
  const lowerName = voice.name.toLowerCase();
  let score = 0;

  for (let i = 0; i < PREFERRED_VOICE_KEYWORDS.length; i += 1) {
    const keyword = PREFERRED_VOICE_KEYWORDS[i];
    if (keyword && lowerName.includes(keyword)) {
      score += 20 - i * 2;
    }
  }

  if (voice.localService) {
    score += 1;
  }

  return score;
}

function matchesLocaleTier(voiceLang: string, tier: string): boolean {
  const normalized = normalizeLangTag(voiceLang);
  if (normalized === tier) {
    return true;
  }
  if (!tier.includes('-')) {
    return normalized.startsWith(`${tier}-`);
  }
  return false;
}

function pickBestMatchForTiers(
  voices: readonly SpeechSynthesisVoice[],
  tiers: readonly string[],
): SpeechSynthesisVoice | null {
  for (const tier of tiers) {
    const candidates = voices.filter((voice) =>
      matchesLocaleTier(voice.lang, tier),
    );
    if (candidates.length === 0) {
      continue;
    }

    let bestVoice: SpeechSynthesisVoice | null = null;
    let bestScore = Number.NEGATIVE_INFINITY;

    for (const candidate of candidates) {
      const score = scoreVoiceQuality(candidate);
      if (score > bestScore) {
        bestScore = score;
        bestVoice = candidate;
      }
    }

    if (bestVoice) {
      return bestVoice;
    }
  }

  return null;
}

/**
 * Selects the clearest available speech synthesis voice for a target language.
 * For Marathi ('mr'), falls back to 'hi-IN'/'hi' first, then any available voice.
 */
export function selectBestVoice(
  voices: readonly SpeechSynthesisVoice[],
  lang: Language,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) {
    return null;
  }

  switch (lang) {
    case 'en':
      return (
        pickBestMatchForTiers(voices, ['en-in', 'en-gb', 'en']) ??
        voices[0] ??
        null
      );
    case 'hi':
      return (
        pickBestMatchForTiers(voices, ['hi-in', 'hi']) ?? voices[0] ?? null
      );
    case 'mr':
      return (
        pickBestMatchForTiers(voices, ['mr-in', 'mr']) ??
        pickBestMatchForTiers(voices, ['hi-in', 'hi']) ??
        voices[0] ??
        null
      );
  }
}

export function resolveVoiceForLanguage(
  voices: readonly SpeechSynthesisVoice[],
  lang: Language,
): TtsVoiceResolution {
  if (voices.length === 0) {
    return {
      status: 'no_voices',
      voice: null,
      requestedLang: lang,
      actualLang: null,
      isFallback: false,
    };
  }

  const selectedVoice = selectBestVoice(voices, lang);
  if (!selectedVoice) {
    return {
      status: 'no_voices',
      voice: null,
      requestedLang: lang,
      actualLang: null,
      isFallback: false,
    };
  }

  const actualLang = inferActualLanguage(selectedVoice.lang);
  return {
    status: 'ready',
    voice: selectedVoice,
    requestedLang: lang,
    actualLang,
    isFallback: actualLang !== lang,
  };
}

/**
 * Resolves the voice for `lang`, waiting for `voiceschanged` up to `timeoutMs`
 * ONLY when `getVoices()` is initially empty. Cleans up listeners and timers
 * when cancelled or resolved.
 */
export function waitForTtsResolution(
  lang: Language,
  timeoutMs = DEFAULT_VOICES_TIMEOUT_MS,
): { promise: Promise<TtsVoiceResolution>; cancel: () => void } {
  if (!isSpeechSynthesisSupported()) {
    return {
      promise: Promise.resolve({
        status: 'unsupported',
        voice: null,
        requestedLang: lang,
        actualLang: null,
        isFallback: false,
      }),
      cancel: () => {},
    };
  }

  const cached = resolvedVoiceCache.get(lang);
  if (cached && cached.status === 'ready') {
    return {
      promise: Promise.resolve(cached),
      cancel: () => {},
    };
  }

  const immediateVoices = readVoicesSafe();
  if (immediateVoices.length > 0) {
    const resolved = resolveVoiceForLanguage(immediateVoices, lang);
    if (resolved.status === 'ready') {
      resolvedVoiceCache.set(lang, resolved);
    }
    return {
      promise: Promise.resolve(resolved),
      cancel: () => {},
    };
  }

  let settled = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let cleanupListeners = () => {};

  const cleanup = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    cleanupListeners();
    cleanupListeners = () => {};
  };

  const promise = new Promise<TtsVoiceResolution>((resolve) => {
    const finish = (voices: readonly SpeechSynthesisVoice[]) => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      const resolution = resolveVoiceForLanguage(voices, lang);
      if (resolution.status === 'ready') {
        resolvedVoiceCache.set(lang, resolution);
      }
      resolve(resolution);
    };

    try {
      const synth = window.speechSynthesis;
      const onVoicesChanged = () => {
        const nextVoices = readVoicesSafe();
        if (nextVoices.length > 0) {
          finish(nextVoices);
        }
      };

      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', onVoicesChanged);
        cleanupListeners = () => {
          try {
            synth.removeEventListener('voiceschanged', onVoicesChanged);
          } catch {
            // Ignore cleanup issues.
          }
        };
      } else if ('onvoiceschanged' in synth) {
        const previousHandler = synth.onvoiceschanged;
        synth.onvoiceschanged = onVoicesChanged;
        cleanupListeners = () => {
          try {
            if (synth.onvoiceschanged === onVoicesChanged) {
              synth.onvoiceschanged = previousHandler ?? null;
            }
          } catch {
            // Ignore cleanup issues.
          }
        };
      }

      timerId = setTimeout(() => {
        finish(readVoicesSafe());
      }, timeoutMs);
    } catch {
      finish(readVoicesSafe());
    }
  });

  const cancel = () => {
    settled = true;
    cleanup();
  };

  return { promise, cancel };
}

function prepareSpeechText(rawText: string): string {
  const paused = rawText
    .trim()
    .replace(/\s*\/\s*/g, ', ')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/,\s*,+/g, ',')
    .trim();

  if (!paused) {
    return '';
  }

  if (/[.।?!]$/.test(paused)) {
    return paused;
  }

  return `${paused}.`;
}

/**
 * Cancels any active or queued speech synthesis utterance silently.
 */
export function stopSpeech(): void {
  if (!isSpeechSynthesisSupported()) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Silent fallback (Invariant I4): never throw or log console errors.
  }
}

function dispatchUtterance(
  cleanedText: string,
  lang: Language,
  resolution: TtsVoiceResolution,
  onStateChange?: (speaking: boolean) => void,
): void {
  if (resolution.status !== 'ready' || !resolution.voice) {
    onStateChange?.(false);
    return;
  }

  try {
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(cleanedText);
    const prosody = PROSODY_MAP[lang];

    utterance.voice = resolution.voice;
    utterance.lang = resolution.voice.lang || LANG_LOCALE_MAP[lang];
    utterance.rate = prosody.rate;
    utterance.pitch = prosody.pitch;
    utterance.volume = prosody.volume;

    utterance.onstart = () => {
      onStateChange?.(true);
    };
    utterance.onend = () => {
      onStateChange?.(false);
    };
    utterance.onerror = () => {
      onStateChange?.(false);
    };

    onStateChange?.(true);
    window.speechSynthesis.speak(utterance);
  } catch {
    onStateChange?.(false);
  }
}

/**
 * Reads a prompt aloud using the browser Web Speech API.
 * Must ONLY be invoked from explicit user tap handlers.
 * Calls speechSynthesis.speak() synchronously from the pre-warmed voice cache,
 * or immediately with the best available / browser-default voice if cache isn't ready.
 * Degrades silently if TTS is unavailable (Invariant I4).
 */
export function speakPrompt(
  text: string,
  lang: Language,
  onStateChange?: (speaking: boolean) => void,
  onVoiceResolved?: (resolution: TtsVoiceResolution) => void,
): () => void {
  const cleanedText = prepareSpeechText(text);
  if (!cleanedText || !isSpeechSynthesisSupported()) {
    onVoiceResolved?.({
      status: isSpeechSynthesisSupported() ? 'no_voices' : 'unsupported',
      voice: null,
      requestedLang: lang,
      actualLang: null,
      isFallback: false,
    });
    onStateChange?.(false);
    return () => {};
  }

  const cached = resolvedVoiceCache.get(lang);
  if (cached && cached.status === 'ready') {
    onVoiceResolved?.(cached);
    dispatchUtterance(cleanedText, lang, cached, onStateChange);
    return () => {};
  }

  const immediateVoices = readVoicesSafe();
  if (immediateVoices.length > 0) {
    const resolution = resolveVoiceForLanguage(immediateVoices, lang);
    if (resolution.status === 'ready') {
      resolvedVoiceCache.set(lang, resolution);
    }
    onVoiceResolved?.(resolution);
    dispatchUtterance(cleanedText, lang, resolution, onStateChange);
    return () => {};
  }

  // Cache isn't ready and getVoices() is still empty: speak synchronously
  // immediately using the target locale so user-gesture activation is preserved.
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanedText);
    const prosody = PROSODY_MAP[lang];
    utterance.lang = LANG_LOCALE_MAP[lang];
    utterance.rate = prosody.rate;
    utterance.pitch = prosody.pitch;
    utterance.volume = prosody.volume;
    utterance.onstart = () => {
      onStateChange?.(true);
    };
    utterance.onend = () => {
      onStateChange?.(false);
    };
    utterance.onerror = () => {
      onStateChange?.(false);
    };
    onStateChange?.(true);
    window.speechSynthesis.speak(utterance);
  } catch {
    onStateChange?.(false);
  }

  return () => {};
}
