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
      'Output ONLY strict JSON matching the schema.',
      'Score neuro, cardiac, airway, and trauma independently from 0.0 (not indicated) to 1.0 (primary acute emergency); keep unrelated categories near 0.0-0.2.',
      'Safety: NEVER call symptoms harmless, never advise waiting/sleeping, never prescribe oral drugs, water, or sugar if drowsy.',
      `Write 1 concise phrase for clinicalSummary (<=100 chars) and 1 immediate first-aid/dispatch phrase for keyActionNote (<=80 chars) strictly in ${langLabel}.`,
      `Allowlisted detectedFlags: ${Array.from(ALLOWLISTED_FLAGS).join(', ')}.`,
      `Caller text: "${callerText}"`,
    ].join('\n');

    const primaryModel =
      (Deno.env.get('GEMINI_MODEL') ?? '').trim().replace(/^['"]|['"]$/g, '') ||
      'gemini-3.5-flash-lite';
    const candidateModels =
      primaryModel === 'gemini-3.8-flash'
        ? ['gemini-3.8-flash']
        : [primaryModel, 'gemini-3.8-flash'];

    const requestBody = (model: string) =>
      JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0,
          maxOutputTokens: 320,
          ...(model === 'gemini-3.8-flash'
            ? { thinkingConfig: { thinkingLevel: 'low' } }
            : {}),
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
      });

    let res: Response | null = null;
    let lastModel = candidateModels[0];
    for (const model of candidateModels) {
      if (controller.signal.aborted) break;
      lastModel = model;
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const attempt = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: requestBody(model),
      });
      res = attempt;
      if (attempt.ok || attempt.status !== 404) {
        break;
      }
    }

    if (!res || !res.ok) {
      return jsonResponse(
        {
          fallback: true,
          fallbackReason: res
            ? `gemini_${lastModel}_http_${res.status}`
            : 'timeout_2200ms',
        },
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
      model: lastModel,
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
