import { TIMINGS_MS } from '../constants/app';
import { ALLOWLISTED_CLINICAL_FLAGS } from '../engine/cmp-sfl';
import type {
  EmergencyCategory,
  SupportedLanguage,
  SymptomAssistPrior,
} from '../types/emergency';
import { getSupabaseUrl, isSupabaseConfigured } from './supabaseClient';

const metaEnv = (
  import.meta as ImportMeta & { env?: Record<string, string | undefined> }
).env;
const EXPLICIT_ASSIST_URL: string =
  metaEnv?.VITE_TRIAGE_ASSIST_URL?.trim() ?? '';
const SUPABASE_ASSIST_URL: string =
  EXPLICIT_ASSIST_URL ||
  (isSupabaseConfigured()
    ? `${getSupabaseUrl()}/functions/v1/triage-assist`
    : '');

function isUnitRange(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
}

/**
 * Queries the server-side Gemini structured JSON triage-assist endpoint with a hard
 * 2.5s timeout and strict allowlist sanitization. Returns null silently on offline,
 * unconfigured, slow, or malformed responses (Invariant I4).
 */
export async function fetchOnlineSymptomPrior(
  freeText: string,
  language: SupportedLanguage,
): Promise<SymptomAssistPrior | null> {
  const trimmed = freeText.trim();
  if (
    !trimmed ||
    !SUPABASE_ASSIST_URL ||
    typeof navigator === 'undefined' ||
    !navigator.onLine
  ) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    TIMINGS_MS.networkTimeoutMs,
  );

  try {
    const response = await fetch(SUPABASE_ASSIST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: trimmed.slice(0, 600), language }),
      signal: controller.signal,
    });
    if (!response.ok) {
      return null;
    }

    const raw: unknown = await response.json();
    if (!raw || typeof raw !== 'object') {
      return null;
    }

    const rec = raw as Record<string, unknown>;
    const rawScores = rec.scores as Record<string, unknown> | undefined;
    if (!rawScores || !isUnitRange(rec.confidence)) {
      return null;
    }

    const cats: readonly EmergencyCategory[] = [
      'neuro',
      'cardiac',
      'airway',
      'trauma',
    ];
    const scores: Record<EmergencyCategory, number> = {
      neuro: 0,
      cardiac: 0,
      airway: 0,
      trauma: 0,
    };
    for (const c of cats) {
      const val = rawScores[c];
      if (!isUnitRange(val)) {
        return null;
      }
      scores[c] = val;
    }

    const flags: string[] = Array.isArray(rec.detectedFlags)
      ? rec.detectedFlags.filter(
          (f): f is string =>
            typeof f === 'string' && ALLOWLISTED_CLINICAL_FLAGS.has(f),
        )
      : [];

    return {
      scores,
      detectedFlags: flags,
      confidence: rec.confidence,
      source: 'gemini_fused',
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
