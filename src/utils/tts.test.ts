// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost/" }
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearTtsVoiceCache,
  resolveVoiceForLanguage,
  speakPrompt,
  stopSpeech,
  waitForTtsResolution,
} from './tts';

function makeVoice(
  name: string,
  lang: string,
  localService = true,
): SpeechSynthesisVoice {
  return {
    default: false,
    lang,
    localService,
    name,
    voiceURI: name,
  };
}

class MockUtterance {
  text: string;
  lang = '';
  voice: SpeechSynthesisVoice | null = null;
  rate = 1;
  pitch = 1;
  volume = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

describe('tts.ts voice resolution, voiceschanged wait & fallback honesty', () => {
  beforeEach(() => {
    clearTtsVoiceCache();
    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    clearTtsVoiceCache();
  });

  it('resolves voices synchronously when present and caches per language', async () => {
    const enVoice = makeVoice('Google India English', 'en-IN');
    const hiVoice = makeVoice('Google हिन्दी', 'hi-IN');
    const getVoices = vi.fn(() => [enVoice, hiVoice]);
    const addEventListener = vi.fn();

    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices,
        cancel: vi.fn(),
        speak: vi.fn(),
        addEventListener,
        removeEventListener: vi.fn(),
      },
      configurable: true,
    });

    const first = waitForTtsResolution('en', 1000);
    const res1 = await first.promise;
    expect(res1.status).toBe('ready');
    expect(res1.voice?.name).toBe('Google India English');
    expect(res1.actualLang).toBe('en');
    expect(res1.isFallback).toBe(false);
    expect(addEventListener).not.toHaveBeenCalled();

    // Second call uses cache without calling getVoices again
    const callsBeforeCache = getVoices.mock.calls.length;
    const res2 = await waitForTtsResolution('en', 1000).promise;
    expect(res2.voice?.name).toBe('Google India English');
    expect(getVoices.mock.calls.length).toBe(callsBeforeCache);
  });

  it('waits for late voiceschanged event when getVoices() is initially empty and cleans up listeners', async () => {
    let voices: SpeechSynthesisVoice[] = [];
    const listeners = new Map<string, Set<() => void>>();

    const addEventListener = vi.fn((event: string, cb: () => void) => {
      if (!listeners.has(event)) {
        listeners.set(event, new Set());
      }
      listeners.get(event)?.add(cb);
    });
    const removeEventListener = vi.fn((event: string, cb: () => void) => {
      listeners.get(event)?.delete(cb);
    });

    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => voices,
        cancel: vi.fn(),
        speak: vi.fn(),
        addEventListener,
        removeEventListener,
      },
      configurable: true,
    });

    const pending = waitForTtsResolution('hi', 1000);
    expect(addEventListener).toHaveBeenCalledWith(
      'voiceschanged',
      expect.any(Function),
    );

    voices = [makeVoice('Google हिन्दी', 'hi-IN')];
    for (const cb of listeners.get('voiceschanged') ?? []) {
      cb();
    }

    const res = await pending.promise;
    expect(res.status).toBe('ready');
    expect(res.actualLang).toBe('hi');
    expect(res.isFallback).toBe(false);
    expect(removeEventListener).toHaveBeenCalledWith(
      'voiceschanged',
      expect.any(Function),
    );
  });

  it('falls back from mr to hi-IN when mr voice is missing, and to any voice if hi is also missing', () => {
    const hiVoice = makeVoice('Microsoft Kalpana', 'hi-IN');
    const enVoice = makeVoice('Google US English', 'en-US');

    const mrFallbackToHi = resolveVoiceForLanguage([enVoice, hiVoice], 'mr');
    expect(mrFallbackToHi.status).toBe('ready');
    expect(mrFallbackToHi.voice?.lang).toBe('hi-IN');
    expect(mrFallbackToHi.actualLang).toBe('hi');
    expect(mrFallbackToHi.isFallback).toBe(true);

    const mrFallbackToAny = resolveVoiceForLanguage([enVoice], 'mr');
    expect(mrFallbackToAny.status).toBe('ready');
    expect(mrFallbackToAny.voice?.lang).toBe('en-US');
    expect(mrFallbackToAny.actualLang).toBe('en');
    expect(mrFallbackToAny.isFallback).toBe(true);
  });

  it('resolves to no_voices after timeout cap when no voices arrive and cleans up on cancel', async () => {
    vi.useFakeTimers();
    const removeEventListener = vi.fn();
    const speakMock = vi.fn();

    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [],
        cancel: vi.fn(),
        speak: speakMock,
        addEventListener: vi.fn(),
        removeEventListener,
      },
      configurable: true,
    });

    const pending = waitForTtsResolution('mr', 1000);
    await vi.advanceTimersByTimeAsync(1000);
    const res = await pending.promise;
    expect(res.status).toBe('no_voices');
    expect(removeEventListener).toHaveBeenCalled();

    // Even if cache isn't ready yet, speakPrompt calls speechSynthesis.speak synchronously
    const onStateChange = vi.fn();
    speakPrompt('Test prompt', 'mr', onStateChange);
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(onStateChange).toHaveBeenCalledWith(true);
  });

  it('calls speechSynthesis.speak synchronously within the tap handler from pre-warmed cache', async () => {
    const hiVoice = makeVoice('Google हिन्दी', 'hi-IN');
    const speakMock = vi.fn();
    const cancelMock = vi.fn();

    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [hiVoice],
        cancel: cancelMock,
        speak: speakMock,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
      configurable: true,
    });

    // Pre-warm cache
    await waitForTtsResolution('hi', 1000).promise;

    const onVoiceResolved = vi.fn();
    speakPrompt('संतुलन जांच', 'hi', undefined, onVoiceResolved);

    // Synchronous call without any await
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(onVoiceResolved).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ready', actualLang: 'hi' }),
    );
  });

  it('handles onvoiceschanged fallback, utterance lifecycle events, and unsupported stopSpeech safely', async () => {
    const enVoice = makeVoice('English India', 'en-IN');
    let voices: SpeechSynthesisVoice[] = [];
    let capturedUtterance: MockUtterance | undefined;
    const synthMock: {
      getVoices: () => SpeechSynthesisVoice[];
      cancel: ReturnType<typeof vi.fn>;
      speak: (u: MockUtterance) => void;
      onvoiceschanged: (() => void) | null;
    } = {
      getVoices: () => voices,
      cancel: vi.fn(),
      speak: (u: MockUtterance) => {
        capturedUtterance = u;
      },
      onvoiceschanged: null,
    };

    Object.defineProperty(window, 'speechSynthesis', {
      value: synthMock,
      configurable: true,
    });

    const pending = waitForTtsResolution('en', 1000);
    voices = [enVoice];
    synthMock.onvoiceschanged?.();
    const res = await pending.promise;
    expect(res.status).toBe('ready');
    expect(synthMock.onvoiceschanged).toBeNull();

    const onStateChange = vi.fn();
    speakPrompt('  Balance / Eyes — check  ', 'en', onStateChange);
    expect(capturedUtterance?.text).toBe('Balance, Eyes, check.');
    capturedUtterance?.onstart?.();
    expect(onStateChange).toHaveBeenCalledWith(true);
    capturedUtterance?.onend?.();
    expect(onStateChange).toHaveBeenCalledWith(false);
    capturedUtterance?.onerror?.();
    expect(onStateChange).toHaveBeenLastCalledWith(false);

    // Empty text returns unsupported/no_voices cleanly
    const onEmptyResolved = vi.fn();
    speakPrompt('   ', 'en', onStateChange, onEmptyResolved);
    expect(onEmptyResolved).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'no_voices' }),
    );

    // stopSpeech when cancel throws or speechSynthesis missing does not throw
    synthMock.cancel.mockImplementation(() => {
      throw new Error('cancel failed');
    });
    expect(() => stopSpeech()).not.toThrow();

    Object.defineProperty(window, 'speechSynthesis', {
      value: undefined,
      configurable: true,
    });
    expect(() => stopSpeech()).not.toThrow();
    expect((await waitForTtsResolution('en').promise).status).toBe(
      'unsupported',
    );
  });
});
