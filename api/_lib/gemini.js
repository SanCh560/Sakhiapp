/**
 * Shared Gemini 2026 Server-Side Client Helper (Vercel / Self-Hosted Node)
 *
 * Uses live-benchmarked, low-latency Gemini models in priority order:
 * 1. gemini-3.5-flash-lite     (~830ms)
 * 2. gemini-3.1-flash-lite     (~990ms)
 * 3. gemini-3-flash-preview    (~1030ms)
 * 4. gemini-flash-lite-latest  (fallback)
 *
 * Keeps GEMINI_API_KEY strictly server-side so it is never leaked to browsers.
 */

export const GEMINI_CHAT_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-flash-lite-latest'
];

export const GEMINI_HOTEL_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-flash-lite-latest'
];

export function getGeminiApiKey() {
  const raw = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '';
  return raw.replace(/["']/g, '').trim();
}

export function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  return { url, key, isConfigured: Boolean(url && key && !url.includes('xyzcompany')) };
}

export function sanitizeLLMOutput(rawText) {
  if (!rawText) return '';
  let text = String(rawText);

  // Strip internal thinking / self-correction blocks
  text = text.replace(/\*?\s*(?:Self-Correction|Thinking|Analysis|Reasoning|Internal Monologue|Thought Process):?\s*\*?[\s\S]*?(?=\n\n|\n[A-Z]|$)/gi, '');
  text = text.replace(/^(?:\s*\*?\s*(?:Self-Correction|Thinking|Analysis|Reasoning|Thought Process):?\s*\*?.*?\n)+/gms, '');

  const selfCorrectionIndex = text.search(/\*?\s*(?:Self-Correction|Thinking|Analysis|Reasoning):?\s*\*?/i);
  if (selfCorrectionIndex !== -1) {
    text = text.substring(0, selfCorrectionIndex);
  }

  if (text.includes('? Yes') || text.includes('? Yes.')) {
    text = text.replace(/^(?:\d+\..*?\?\s*Yes\.?\s*)+/gi, '');
  }

  if (text.includes('* Strongest suit:') || text.includes('* Role:') || text.includes('* Response:') || text.includes('* Option')) {
    const parts = text.split(/\*\s*(?:Strongest suit|Role|Response|Answer|Message|Option \d+):\s*/i);
    text = parts[parts.length - 1];
  }

  text = text.replace(/\*?\s*(?:Sentence\s*\d+|Step\s*\d+)\s*(?:\([^)]*\))?:?\*?\s*/gi, '');
  text = text
    .replace(/^(\s*\*?\s*\*?(?:option|draft)\s*\d*:?\*?\*?\s*)+/gi, '')
    .replace(/^[#\d.-]+\s*/g, '')
    .trim();

  if (text.startsWith('"') && text.endsWith('"')) {
    text = text.slice(1, -1).trim();
  }

  return text;
}

export async function callGeminiGenerate({
  systemInstruction,
  contents,
  generationConfig = {},
  models = GEMINI_CHAT_MODELS,
  timeoutMs = 8000
}) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return { ok: false, error: 'GEMINI_API_KEY is not configured on the server.', model: null, text: null };
  }

  let lastError = 'No Gemini models responded';

  for (const modelName of models) {
    try {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const body = {
        contents,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1024,
          ...generationConfig
        }
      };

      if (systemInstruction) {
        body.system_instruction = { parts: [{ text: systemInstruction }] };
      }

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs)
      });

      if (response.ok) {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (text) {
          return { ok: true, model: modelName, text };
        }
        lastError = `Empty response from ${modelName}`;
      } else {
        const errBody = await response.text().catch(() => '');
        lastError = `${modelName} HTTP ${response.status}: ${errBody.slice(0, 140)}`;
      }
    } catch (err) {
      lastError = `${modelName} error: ${err.message}`;
    }
  }

  return { ok: false, error: lastError, model: null, text: null };
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on?.('data', (chunk) => {
      raw += chunk;
    });
    req.on?.('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on?.('error', () => resolve({}));
  });
}

export const GEMINI_TTS_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
  'gemini-2.5-flash-preview-tts'
];

const ALLOWED_ORIGINS = new Set([
  'https://sakhi-ai.web.app',
  'https://sakhi-ai.firebaseapp.com',
  'https://sakhi-solo-travel-2026.web.app',
  'https://sakhi-solo-travel-2026.firebaseapp.com',
  'https://sakhiapp-xfbg.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:5000'
]);

export function applyCorsHeaders(req, res) {
  const origin = req.headers?.origin || '';
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader?.('Access-Control-Allow-Origin', origin);
    res.setHeader?.('Vary', 'Origin');
  }
  res.setHeader?.('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader?.('Access-Control-Allow-Headers', 'Content-Type');
}

export function sendJson(res, status, payload) {
  res.setHeader?.('Content-Type', 'application/json');
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    return res.status(status).json(payload);
  }
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}
