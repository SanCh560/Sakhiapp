/**
 * Serverless Endpoint: POST /api/chat
 * Secure server-side Sakhi AI Companion powered by Gemini 3.5 Flash Lite.
 */

import { callGeminiGenerate, sanitizeLLMOutput, readJsonBody, sendJson, GEMINI_CHAT_MODELS } from './_lib/gemini.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader?.('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader?.('Access-Control-Allow-Headers', 'Content-Type');
    return sendJson(res, 200, { ok: true });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed. Use POST.' });
  }

  const start = Date.now();
  const body = await readJsonBody(req);
  const { userPrompt, systemInstruction, conversationHistory = [] } = body || {};

  if (!userPrompt || typeof userPrompt !== 'string' || !userPrompt.trim()) {
    return sendJson(res, 400, { ok: false, error: 'Missing userPrompt' });
  }

  const trimmedPrompt = userPrompt.trim().slice(0, 2000);
  let contents = [];
  if (Array.isArray(conversationHistory) && conversationHistory.length > 0) {
    contents = conversationHistory.slice(-10).map((msg) => ({
      role: msg.sender === 'sakhi' || msg.sender === 'aura' || msg.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(msg.text || msg.content || '').slice(0, 1500) }]
    })).filter((c) => c.parts[0].text.length > 0);
  }

  if (contents.length === 0 || contents[contents.length - 1].parts[0].text !== trimmedPrompt) {
    contents.push({ role: 'user', parts: [{ text: trimmedPrompt }] });
  }

  const result = await callGeminiGenerate({
    systemInstruction: systemInstruction || 'You are Sakhi, an empathetic, safety-first AI travel companion for solo female travellers. Answer warmly and concisely in 2-4 clean sentences without meta-commentary.',
    contents,
    models: GEMINI_CHAT_MODELS,
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 1024
    },
    timeoutMs: 8000
  });

  if (!result.ok) {
    return sendJson(res, 503, {
      ok: false,
      error: result.error,
      latencyMs: Date.now() - start
    });
  }

  const cleaned = sanitizeLLMOutput(result.text);
  return sendJson(res, 200, {
    ok: true,
    reply: cleaned || result.text.trim(),
    model: result.model,
    latencyMs: Date.now() - start
  });
}
