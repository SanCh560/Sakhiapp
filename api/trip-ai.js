/**
 * Serverless Endpoint: POST /api/trip-ai
 * Unified Next-Gen Gemini 3.5 Flash Lite structured travel intelligence:
 *   - mode: "itinerary"    -> Personalized N-day solo-female itinerary JSON
 *   - mode: "packing"      -> Weather & destination-aware packing checklist JSON
 *   - mode: "safety-brief" -> Concise real-world safety, scam, transit & etiquette brief
 *   - mode: "translate"    -> Live phrase translator + phonetic guide
 */

import { callGeminiGenerate, GEMINI_CHAT_MODELS, readJsonBody, applyCorsHeaders, sendJson } from './_lib/gemini.js';

function parseJsonSafe(raw) {
  const cleaned = String(raw || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

export default async function handler(req, res) {
  applyCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    return sendJson(res, 200, { ok: true });
  }
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed. Use POST.' });
  }

  const start = Date.now();
  const body = await readJsonBody(req);
  const { mode, cityName = '', countryName = '', language = 'local language', ...rest } = body || {};

  if (!mode) {
    return sendJson(res, 400, { ok: false, error: 'Missing mode (itinerary | packing | safety-brief | translate)' });
  }

  let systemInstruction = 'You are Sakhi, an expert solo female travel safety advisor. Return ONLY valid JSON matching the requested schema. No markdown fences.';
  let prompt = '';
  let maxOutputTokens = 2048;

  if (mode === 'itinerary') {
    const days = Math.min(10, Math.max(1, parseInt(rest.durationDays || 5, 10) || 5));
    const vibe = String(rest.vibe || rest.energyLevel || 'Moderate balanced pace').slice(0, 200);
    const budget = String(rest.budgetTier || 'Balanced ($$)').slice(0, 80);
    const stay = String(rest.bookedStayName || `${cityName} Central Area`).slice(0, 150);
    const interests = String(rest.interests || '').slice(0, 300);
    const weather = String(rest.weatherSummary || 'Mild conditions').slice(0, 200);

    prompt = `Create a realistic, real-place-only ${days}-day solo female itinerary for ${cityName}, ${countryName}.
Traveller context:
- Accommodation base: ${stay}
- Energy / pace: ${vibe}
- Budget: ${budget}
- Weather context: ${weather}
- Interests: ${interests || 'Safe cultural highlights, specialty cafes, scenic daylight walks, solo-friendly dining'}

Return ONLY a JSON array of ${days} objects with this exact schema:
[
  {
    "day": 1,
    "title": "Day 1: Short descriptive title",
    "theme": "Arrival & Orientation",
    "energyRequired": "🌿 Moderate",
    "items": [
      { "time": "09:30", "title": "Real venue/place name", "notes": "Concise solo-female safety or practical tip" }
    ]
  }
]
Include 3 to 4 items per day. Use REAL places in ${cityName}, never invented placeholder names. Keep evening activities in well-lit, populated areas.`;
  } else if (mode === 'packing') {
    const days = Math.min(21, Math.max(1, parseInt(rest.durationDays || 5, 10) || 5));
    const weather = String(rest.weatherSummary || 'Variable seasonal weather').slice(0, 200);
    prompt = `Generate a smart, concise solo female packing checklist of 8 essential destination-specific items for a ${days}-day trip to ${cityName}, ${countryName}.
Weather: ${weather}.
Include practical country-specific items (correct power plug type, dress code if relevant, transit/payment tips, personal safety item).
Return ONLY a JSON array:
[
  { "item": "Specific item name (max 70 chars)", "category": "Essential|Tech|Safety|Clothing|Health|Money" }
]`;
    maxOutputTokens = 1024;
  } else if (mode === 'safety-brief') {
    prompt = `Provide a concise, practical, non-alarmist solo female safety & arrival briefing for ${cityName}, ${countryName}.
Return ONLY a JSON object with this exact schema:
{
  "headline": "Short confident 1-line summary (max 90 chars)",
  "safestArrivalTip": "Specific real airport-to-center transit advice (max 160 chars)",
  "bestNeighborhoods": ["3 real safe central neighborhoods"],
  "eveningGuidance": "Practical well-lit transit & walking guidance (max 160 chars)",
  "scamAlerts": ["2 concise common tourist scams to watch for"],
  "etiquetteTip": "1 key local cultural or tipping tip (max 120 chars)",
  "emergencyPhrases": [
    { "english": "Help me, please!", "translation": "Exact local phrase", "phonetic": "Easy phonetic pronunciation" },
    { "english": "Where is the nearest metro/station?", "translation": "Exact local phrase", "phonetic": "Easy phonetic pronunciation" },
    { "english": "Call the police, please.", "translation": "Exact local phrase", "phonetic": "Easy phonetic pronunciation" }
  ]
}`;
    maxOutputTokens = 1024;
  } else if (mode === 'translate') {
    const phrase = String(rest.phrase || '').trim().slice(0, 300);
    if (!phrase) {
      return sendJson(res, 400, { ok: false, error: 'Missing phrase to translate' });
    }
    prompt = `Translate this English traveller phrase accurately and politely into ${language} (spoken in ${cityName || 'the destination'}, ${countryName}).
Phrase: "${phrase}"
Return ONLY a JSON object:
{
  "english": "${phrase.replace(/"/g, '\\"')}",
  "translation": "Natural local translation",
  "phonetic": "Easy English phonetic pronunciation",
  "language": "${language}",
  "tip": "Optional 1-sentence politeness/usage note"
}`;
    maxOutputTokens = 512;
  } else {
    return sendJson(res, 400, { ok: false, error: `Unsupported mode: ${mode}` });
  }

  const result = await callGeminiGenerate({
    systemInstruction,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    models: GEMINI_CHAT_MODELS,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: mode === 'translate' ? 0.1 : 0.25,
      maxOutputTokens
    },
    timeoutMs: 12000
  });

  if (!result.ok) {
    return sendJson(res, 503, { ok: false, error: result.error, latencyMs: Date.now() - start });
  }

  try {
    const data = parseJsonSafe(result.text);
    return sendJson(res, 200, {
      ok: true,
      mode,
      data,
      model: result.model,
      latencyMs: Date.now() - start
    });
  } catch (err) {
    return sendJson(res, 502, {
      ok: false,
      error: `Failed to parse ${mode} JSON: ${err.message}`,
      latencyMs: Date.now() - start
    });
  }
}
