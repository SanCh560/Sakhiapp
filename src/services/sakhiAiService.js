/**
 * Sakhi Next-Gen AI Client Service (2026)
 *
 * Connects the frontend to secure server-side Gemini 3.5 Flash Lite &
 * Gemini 3.8 Flash Lite TTS endpoints:
 *   - speakWithAiVoice()        -> Native studio-quality pronunciation (with offline Web Speech fallback)
 *   - generateAiItinerary()     -> Custom real-place N-day itinerary tailored to budget/pace/weather
 *   - generateAiPackingList()   -> Destination & weather-aware packing checklist
 *   - generateAiSafetyBrief()   -> Live city safety, scam, transit & phrase brief
 *   - translatePhraseWithAi()   -> Instant polite phrase translator + phonetic guide
 */

const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : (typeof process !== 'undefined' ? process.env : {});

function getApiBase() {
  if (env?.VITE_API_BASE_URL) return String(env.VITE_API_BASE_URL).replace(/\/$/, '');
  if (typeof window !== 'undefined') {
    const h = window.location.hostname;
    if (h.endsWith('.web.app') || h.endsWith('.firebaseapp.com')) {
      return 'https://sakhiapp-xfbg.vercel.app';
    }
  }
  return '';
}

const audioMemoryCache = new Map();
let activeAudioEl = null;

function stopCurrentAudio() {
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function playBase64Audio(mimeType, base64Data, onEnd) {
  stopCurrentAudio();
  const audio = new Audio(`data:${mimeType};base64,${base64Data}`);
  activeAudioEl = audio;
  audio.onended = () => {
    activeAudioEl = null;
    if (onEnd) onEnd();
  };
  audio.onerror = () => {
    activeAudioEl = null;
    if (onEnd) onEnd();
  };
  return audio.play();
}

function fallbackBrowserSpeak(text, langCode = 'en-US', onEnd) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onEnd) setTimeout(onEnd, 1200);
    return;
  }
  try {
    stopCurrentAudio();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;
    utterance.rate = 0.92;
    utterance.onend = () => onEnd && onEnd();
    utterance.onerror = () => onEnd && onEnd();
    window.speechSynthesis.speak(utterance);
  } catch {
    if (onEnd) setTimeout(onEnd, 1200);
  }
}

export function detectLangCode(languageLabel = '') {
  const l = String(languageLabel).toLowerCase();
  if (l.includes('czech')) return 'cs-CZ';
  if (l.includes('french')) return 'fr-FR';
  if (l.includes('german')) return 'de-DE';
  if (l.includes('spanish')) return 'es-ES';
  if (l.includes('italian')) return 'it-IT';
  if (l.includes('portuguese')) return 'pt-PT';
  if (l.includes('japanese')) return 'ja-JP';
  if (l.includes('korean')) return 'ko-KR';
  if (l.includes('dutch')) return 'nl-NL';
  if (l.includes('hungarian')) return 'hu-HU';
  if (l.includes('danish')) return 'da-DK';
  if (l.includes('icelandic')) return 'is-IS';
  if (l.includes('thai')) return 'th-TH';
  if (l.includes('hindi')) return 'hi-IN';
  return 'en-US';
}

/**
 * Play natural AI voice (Gemini 3.8 Flash Lite TTS), cached per phrase,
 * with automatic fallback to browser SpeechSynthesis when offline.
 */
export async function speakWithAiVoice({ text, languageHint = '', isOffline = false, onStart, onEnd }) {
  if (!text) return;
  if (onStart) onStart();

  const cacheKey = `${languageHint}::${text}`.toLowerCase();
  const cached = audioMemoryCache.get(cacheKey);
  if (cached) {
    try {
      await playBase64Audio(cached.mimeType, cached.audioBase64, onEnd);
      return { source: 'gemini-tts-cache' };
    } catch {
      // fall through
    }
  }

  if (!isOffline && typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      const res = await fetch(`${getApiBase()}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, languageHint }),
        signal: AbortSignal.timeout(10000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && data?.audioBase64) {
          audioMemoryCache.set(cacheKey, { mimeType: data.mimeType || 'audio/wav', audioBase64: data.audioBase64 });
          await playBase64Audio(data.mimeType || 'audio/wav', data.audioBase64, onEnd);
          return { source: data.model || 'gemini-tts' };
        }
      }
    } catch {
      // fall back to Web Speech API
    }
  }

  fallbackBrowserSpeak(text, detectLangCode(languageHint), onEnd);
  return { source: 'browser-tts-fallback' };
}

async function callTripAi(payload, timeoutMs = 14000) {
  const res = await fetch(`${getApiBase()}/api/trip-ai`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) {
    throw new Error(`AI service HTTP ${res.status}`);
  }
  const json = await res.json();
  if (!json?.ok || !json?.data) {
    throw new Error(json?.error || 'AI service returned empty payload');
  }
  return json;
}

export async function generateAiItinerary({ cityName, countryName, durationDays, vibe, budgetTier, bookedStayName, interests, weatherSummary }) {
  const res = await callTripAi({
    mode: 'itinerary',
    cityName,
    countryName,
    durationDays,
    vibe,
    budgetTier,
    bookedStayName,
    interests,
    weatherSummary
  });
  return Array.isArray(res.data) ? { days: res.data, model: res.model } : null;
}

export async function generateAiPackingList({ cityName, countryName, durationDays, weatherSummary }) {
  const res = await callTripAi({
    mode: 'packing',
    cityName,
    countryName,
    durationDays,
    weatherSummary
  });
  return Array.isArray(res.data) ? { items: res.data, model: res.model } : null;
}

export async function generateAiSafetyBrief({ cityName, countryName }) {
  const cacheKey = `sakhi_ai_safety_brief_${String(cityName).toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
  try {
    const cachedRaw = localStorage.getItem(cacheKey);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (cached?.data && Date.now() - (cached.ts || 0) < 24 * 60 * 60 * 1000) {
        return cached;
      }
    }
  } catch {
    // ignore
  }

  const res = await callTripAi({
    mode: 'safety-brief',
    cityName,
    countryName
  });
  const payload = { data: res.data, model: res.model, ts: Date.now() };
  try {
    localStorage.setItem(cacheKey, JSON.stringify(payload));
  } catch {
    // ignore
  }
  return payload;
}

export async function translatePhraseWithAi({ phrase, language, cityName, countryName }) {
  const res = await callTripAi({
    mode: 'translate',
    phrase,
    language,
    cityName,
    countryName
  });
  return { ...res.data, model: res.model };
}
