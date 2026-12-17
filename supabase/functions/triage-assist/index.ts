import {
  CORS_HEADERS,
  jsonResponse,
  readBoundedJson,
} from '../_shared/security.ts';

const ALLOWLISTED_FLAGS = new Set([
  'POSSIBLE_ARREST',
  'UNRESPONSIVE_COLLAPSE',
  'SILENT_CHOKING',
  'MASSIVE_HEMORRHAGE',
  'BEFAST_CUE',
  'LVO_CUE',
  'HEMORRHAGIC_HEADACHE_CUE',
  'ACTIVE_SEIZURE_CUE',
  'HYPOGLYCEMIA_CUE',
  'CHEST_PAIN_CUE',
  'CARDIOGENIC_SHOCK_CUE',
  'ANAPHYLAXIS_CUE',
  'HYPOXIA_CYANOSIS_CUE',
  'DROWNING_SMOKE_CUE',
  'CSPINE_ACCIDENT_CUE',
  'HEAD_TRAUMA_CUE',
  'MAJOR_BURNS_CUE',
  'SNAKEBITE_CUE',
  'PENETRATING_TRAUMA_CUE',
  'PEDIATRIC_INFANT_CUE',
]);

function clampUnit(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, Math.round(v * 1000) / 1000));
}

function sanitizeNote(v: unknown, maxLen: number): string {
  if (typeof v !== 'string') return '';
  return v
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (Devanagari script)',
  mr: 'Marathi (Devanagari script)',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const geminiKey = (Deno.env.get('GEMINI_API_KEY') ?? '')
    .trim()
    .replace(/^['"]|['"]$/g, '');
  if (!geminiKey) {
    return jsonResponse({ fallback: true, fallbackReason: 'missing_key' }, 200);
  }

  const body = await readBoundedJson(req);
  if (!body || typeof body.text !== 'string' || !body.text.trim()) {
    return jsonResponse({ error: 'text is required' }, 400);
  }

  const langCode =
    body.language === 'hi' || body.language === 'mr' ? body.language : 'en';
  const langLabel = LANGUAGE_NAMES[langCode] ?? 'English';
  const callerText = sanitizeNote(body.text, 600);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2200);

  try {
    const prompt = [
      'You are Prana 108, an Indian Golden Hour emergency pre-hospital triage classifier.',
      'Analyze the emergency description and output ONLY strict JSON matching the schema.',
      'Safety rules: NEVER tell the caller that symptoms are harmless, never advise waiting/sleeping it off, and never prescribe oral drugs (like aspirin or water/sugar if drowsy).',
      `Write clinicalSummary (<=180 chars) and keyActionNote (<=140 chars) strictly in ${langLabel} using calm, plain action words.`,
      `Allowlisted detectedFlags only: ${Array.from(ALLOWLISTED_FLAGS).join(', ')}.`,
      `Caller text: "${callerText}"`,
    ].join('\n');

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
          maxOutputTokens: 512,
          thinkingConfig: { thinkingBudget: 0 },
          responseSchema: {
            type: 'OBJECT',
            required: [
              'scores',
              'detectedFlags',
              'confidence',
              'clinicalSummary',
              'keyActionNote',
            ],
            properties: {
              scores: {
                type: 'OBJECT',
                required: ['neuro', 'cardiac', 'airway', 'trauma'],
                properties: {
                  neuro: { type: 'NUMBER' },
                  cardiac: { type: 'NUMBER' },
                  airway: { type: 'NUMBER' },
                  trauma: { type: 'NUMBER' },
                },
              },
              detectedFlags: {
                type: 'ARRAY',
                items: { type: 'STRING' },
              },
              confidence: { type: 'NUMBER' },
              clinicalSummary: { type: 'STRING' },
              keyActionNote: { type: 'STRING' },
            },
          },
        },
      }),
    });

    if (!res.ok) {
      return jsonResponse(
        { fallback: true, fallbackReason: `gemini_http_${res.status}` },
        200,
      );
    }

    const geminiJson = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return jsonResponse(
        { fallback: true, fallbackReason: 'empty_candidate' },
        200,
      );
    }

    const cleanedJsonText = rawText
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleanedJsonText) as Record<string, unknown>;
    if (parsed.fallback === true) {
      return jsonResponse(
        { fallback: true, fallbackReason: 'model_requested_fallback' },
        200,
      );
    }
    const rawScores = (parsed.scores ?? {}) as Record<string, unknown>;
    const flags = Array.isArray(parsed.detectedFlags)
      ? parsed.detectedFlags.filter(
          (f): f is string => typeof f === 'string' && ALLOWLISTED_FLAGS.has(f),
        )
      : [];

    const clinicalSummary = sanitizeNote(parsed.clinicalSummary, 220);
    const keyActionNote = sanitizeNote(parsed.keyActionNote, 180);

    return jsonResponse({
      scores: {
        neuro: clampUnit(rawScores.neuro),
        cardiac: clampUnit(rawScores.cardiac),
        airway: clampUnit(rawScores.airway),
        trauma: clampUnit(rawScores.trauma),
      },
      detectedFlags: Array.from(new Set(flags)),
      confidence: clampUnit(parsed.confidence),
      source: 'gemini_fused',
      ...(clinicalSummary ? { clinicalSummary } : {}),
      ...(keyActionNote ? { keyActionNote } : {}),
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return jsonResponse(
      {
        fallback: true,
        fallbackReason: isAbort ? 'timeout_2200ms' : 'parse_or_fetch_error',
      },
      200,
    );
  } finally {
    clearTimeout(timeout);
  }
});
