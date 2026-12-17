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

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const geminiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
  if (!geminiKey) {
    return jsonResponse({ fallback: true }, 200);
  }

  const body = await readBoundedJson(req);
  if (!body || typeof body.text !== 'string' || !body.text.trim()) {
    return jsonResponse({ error: 'text is required' }, 400);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2100);

  try {
    const prompt = `Classify this Indian emergency caller description into strictly structured JSON matching {"scores":{"neuro":0..1,"cardiac":0..1,"airway":0..1,"trauma":0..1},"detectedFlags":string[],"confidence":0..1}. Never dismiss red flags. Text (${String(body.language ?? 'en')}): ${body.text.slice(0, 600)}`;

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
        },
      }),
    });

    if (!res.ok) {
      return jsonResponse({ fallback: true }, 200);
    }

    const geminiJson = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return jsonResponse({ fallback: true }, 200);
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const rawScores = (parsed.scores ?? {}) as Record<string, unknown>;
    const flags = Array.isArray(parsed.detectedFlags)
      ? parsed.detectedFlags.filter(
          (f): f is string => typeof f === 'string' && ALLOWLISTED_FLAGS.has(f),
        )
      : [];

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
    });
  } catch {
    return jsonResponse({ fallback: true }, 200);
  } finally {
    clearTimeout(timeout);
  }
});
