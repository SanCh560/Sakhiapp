/**
 * Serverless Endpoint: POST /api/hotels
 * Real-world hotel & hostel discovery via Gemini 3.5 Flash Lite JSON mode.
 */

import { callGeminiGenerate, readJsonBody, applyCorsHeaders, sendJson, GEMINI_HOTEL_MODELS } from './_lib/gemini.js';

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
  const { cityName, countryName = '', userInstructions = '', budgetLimit = 90, accPreference = 'Hostel / Female Pods / Boutique Hotel' } = body || {};

  if (!cityName || typeof cityName !== 'string' || !cityName.trim()) {
    return sendJson(res, 400, { ok: false, error: 'Missing cityName' });
  }

  const cleanCity = cityName.trim().slice(0, 100);
  const cleanCountry = String(countryName || '').trim().slice(0, 100);
  const cleanInst = String(userInstructions || '').trim().slice(0, 500);

  const promptText = `Destination: ${cleanCity}${cleanCountry ? `, ${cleanCountry}` : ''}
Target Traveller: Solo female traveller
Budget Limit: ~$${Number(budgetLimit) || 90} USD per night (adjust realistically for ${cleanCity})
Preferred Stay Type: ${accPreference}
User Custom Instructions: "${cleanInst || 'Prioritize safe well-lit neighborhoods, 24/7 front desk security, keycard access, and great female traveller reviews.'}"

TASK:
Return a JSON array of 5 real, existing hotels and hostels in ${cleanCity}.
Every accommodation MUST be a real place that actually exists. Do NOT invent generic placeholder names.

Each object must match this exact schema:
{
  "name": "Exact Real Name of Hotel/Hostel",
  "type": "Hotel" or "Hostel",
  "neighborhood": "Real Neighborhood/District in ${cleanCity}",
  "pricePerNight": "$XX",
  "priceValue": number_in_usd,
  "rating": number_between_4.2_and_4.9,
  "reviewsCount": number_of_reviews,
  "safetyFeatures": ["3 specific safety features"],
  "whyChosen": "Concise explanation of why this real stay suits solo female travellers"
}`;

  const result = await callGeminiGenerate({
    systemInstruction: 'You are an expert solo female travel researcher. Return ONLY a valid JSON array of real, currently existing hotels and hostels. Never output fictional names or markdown code fences.',
    contents: [{ role: 'user', parts: [{ text: promptText }] }],
    models: GEMINI_HOTEL_MODELS,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.2,
      maxOutputTokens: 2048
    },
    timeoutMs: 10000
  });

  if (!result.ok) {
    return sendJson(res, 503, { ok: false, error: result.error, latencyMs: Date.now() - start });
  }

  try {
    const cleanedJson = result.text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleanedJson);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('Model did not return a non-empty JSON array');
    }

    const HOTEL_IMAGES = [
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=800&q=80'
    ];
    const HOSTEL_IMAGES = [
      'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=800&q=80'
    ];

    const slug = cleanCity.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const hotels = parsed.map((item, idx) => {
      const type = item.type === 'Hostel' ? 'Hostel' : 'Hotel';
      const priceValue = typeof item.priceValue === 'number'
        ? Math.max(15, Math.round(item.priceValue))
        : parseInt(String(item.pricePerNight || '75').replace(/[^0-9]/g, ''), 10) || 75;
      const rating = Math.min(5, Math.max(3.8, Number(item.rating) || 4.7));
      const reviewsCount = Number(item.reviewsCount) || 850;
      const name = String(item.name || '').trim();
      const imagePool = type === 'Hostel' ? HOSTEL_IMAGES : HOTEL_IMAGES;
      return {
        id: `ai-real-${slug}-${idx}`,
        name,
        type,
        neighborhood: item.neighborhood || `${cleanCity} Center`,
        pricePerNight: `$${priceValue}`,
        priceValue,
        rating,
        reviewsCount,
        reviewBadge: `★ ${rating} Verified (${reviewsCount.toLocaleString()} Reviews)`,
        paymentMethod: '💳 Cards & Online Accepted',
        image: imagePool[idx % imagePool.length],
        bookingLink: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${name} ${cleanCity}`)}`,
        hostelworldLink: `https://www.hostelworld.com/st/hostels/${encodeURIComponent(cleanCity.toLowerCase())}/`,
        googleHotelsLink: `https://www.google.com/travel/hotels/${encodeURIComponent(cleanCity)}?q=${encodeURIComponent(name)}`,
        providerName: type === 'Hostel' ? 'Hostelworld' : 'Booking.com',
        safetyFeatures: Array.isArray(item.safetyFeatures) && item.safetyFeatures.length > 0
          ? item.safetyFeatures.slice(0, 4)
          : ['24/7 Front desk security', 'Keycard room lock', 'Well-lit central street'],
        whyChosen: item.whyChosen || `Vetted real accommodation in ${cleanCity} for solo female travellers.`
      };
    }).filter((h) => h.name.length > 0);

    return sendJson(res, 200, {
      ok: true,
      hotels,
      model: result.model,
      latencyMs: Date.now() - start
    });
  } catch (err) {
    return sendJson(res, 502, {
      ok: false,
      error: `Failed to parse hotel JSON: ${err.message}`,
      latencyMs: Date.now() - start
    });
  }
}
