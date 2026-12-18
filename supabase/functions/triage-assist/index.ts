import {
  CORS_HEADERS,
  consumeRateLimit,
  createServiceClient,
  extractClientIp,
  getAuditHmacSecret,
  hmacSha256Hex,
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

  try {
    const admin = createServiceClient();
    const auditSecret = await getAuditHmacSecret();
    const ipHash = await hmacSha256Hex(auditSecret, extractClientIp(req));
    const allowed = await consumeRateLimit(admin, `triage:${ipHash}`, 20, 60);
    if (!allowed) {
      return jsonResponse(
        { fallback: true, fallbackReason: 'rate_limited' },
        200,
      );
    }
  } catch {
    // If service credentials are unavailable in staging, continue bounded by timeout
  }

  const langCode =
    body.language === 'hi' || body.language === 'mr' ? body.language : 'en';
  const langLabel = LANGUAGE_NAMES[langCode] ?? 'English';
  const callerText = sanitizeNote(body.text, 600);

  // Strict <= 2.5s SRL budget (2200ms hard server deadline)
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

    const envModel = (Deno.env.get('GEMINI_MODEL') ?? '')
      .trim()
      .replace(/^['"]|['"]$/g, '');
    const defaultFallbacks = ['gemini-2.5-flash-lite', 'gemini-2.5-flash'];
    const candidateModels = Array.from(
      new Set([...(envModel ? [envModel] : []), ...defaultFallbacks]),
    );

    const requestBody = () =>
      JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0,
          maxOutputTokens: 320,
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
    const retryableStatuses = new Set([404, 429, 500, 502, 503, 504]);
    for (let i = 0; i < candidateModels.length; i += 1) {
      if (controller.signal.aborted) break;
      const model = candidateModels[i]!;
      lastModel = model;
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const attemptController = new AbortController();
      const onParentAbort = () => attemptController.abort();
      controller.signal.addEventListener('abort', onParentAbort, {
        once: true,
      });
      const perAttemptMs = i === 0 ? 1900 : 1100;
      const attemptTimer = setTimeout(
        () => attemptController.abort(),
        perAttemptMs,
      );
      try {
        const attempt = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: attemptController.signal,
          body: requestBody(),
        });
        res = attempt;
        if (attempt.ok || !retryableStatuses.has(attempt.status)) {
          break;
        }
      } catch {
        // Try next candidate model if overall budget allows
      } finally {
        clearTimeout(attemptTimer);
        controller.signal.removeEventListener('abort', onParentAbort);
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
