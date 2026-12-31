/**
 * Serverless Endpoint: POST /api/tts
 * Studio-quality natural voice synthesis powered by Gemini 3.8 Flash Lite TTS.
 * Used for native-sounding emergency flashcards, custom phrase translations,
 * and optional spoken AI companion replies.
 */

import { getGeminiApiKey, GEMINI_TTS_MODELS, readJsonBody, applyCorsHeaders, sendJson } from './_lib/gemini.js';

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
  const { text, languageHint = '', voiceName = 'Kore' } = body || {};

  if (!text || typeof text !== 'string' || !text.trim()) {
    return sendJson(res, 400, { ok: false, error: 'Missing text to speak' });
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return sendJson(res, 503, { ok: false, error: 'GEMINI_API_KEY not configured on server' });
  }

  const cleanText = text.trim().slice(0, 450);
  const prompt = languageHint
    ? `Speak the following phrase clearly, warmly, and naturally in ${languageHint} at a comfortable pace for a traveller: ${cleanText}`
    : `Speak clearly, warmly, and naturally: ${cleanText}`;

  let lastError = 'TTS generation failed';

  for (const modelName of GEMINI_TTS_MODELS) {
    try {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName }
              }
            }
          }
        }),
        signal: AbortSignal.timeout(10000)
      });

      if (response.ok) {
        const data = await response.json();
        const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (inline?.data) {
          return sendJson(res, 200, {
            ok: true,
            mimeType: inline.mimeType || 'audio/wav',
            audioBase64: inline.data,
            model: modelName,
            latencyMs: Date.now() - start
          });
        }
        lastError = `Empty audio response from ${modelName}`;
      } else {
        const errTxt = await response.text().catch(() => '');
        lastError = `${modelName} HTTP ${response.status}: ${errTxt.slice(0, 120)}`;
      }
    } catch (err) {
      lastError = `${modelName} error: ${err.message}`;
    }
  }

  return sendJson(res, 503, { ok: false, error: lastError, latencyMs: Date.now() - start });
}
