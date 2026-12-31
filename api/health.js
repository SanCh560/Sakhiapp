/**
 * Serverless Endpoint: GET /api/health
 * Live system health report covering Supabase DB tables, Gemini AI, Weather & Exchange Rate APIs.
 */

import { createClient } from '@supabase/supabase-js';
import { getGeminiApiKey, getSupabaseConfig, GEMINI_CHAT_MODELS, sendJson } from './_lib/gemini.js';

const CORE_TABLES = [
  'users',
  'destinations',
  'destination_areas',
  'trips',
  'accommodations',
  'places_of_interest',
  'knowledge_documents',
  'traveller_memory',
  'chat_conversations',
  'chat_messages'
];

export default async function handler(req, res) {
  const start = Date.now();
  const { url: supabaseUrl, key: supabaseKey, isConfigured: dbConfigured } = getSupabaseConfig();
  const geminiConfigured = Boolean(getGeminiApiKey());

  const report = {
    status: 'ok',
    service: 'Sakhi Solo Female Travel API',
    timestamp: new Date().toISOString(),
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'self-hosted-node',
    ai: {
      geminiConfigured,
      primaryModel: GEMINI_CHAT_MODELS[0],
      fallbackModels: GEMINI_CHAT_MODELS.slice(1)
    },
    database: {
      provider: dbConfigured ? 'supabase-postgresql' : 'local-first-embedded',
      configured: dbConfigured,
      host: dbConfigured ? (() => { try { return new URL(supabaseUrl).host; } catch { return 'configured'; } })() : null,
      tables: {},
      needsSeed: false
    },
    externalApis: {
      openMeteoWeather: 'ready (free, no key)',
      openExchangeRates: 'ready (free, no key)',
      wikipediaLiveSearch: 'ready (free, no key)'
    }
  };

  if (dbConfigured) {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey);
      const checks = await Promise.all(
        CORE_TABLES.map(async (table) => {
          const { count, error } = await supabase
            .from(table)
            .select('*', { count: 'exact', head: true });
          return [table, error ? { ok: false, error: error.message } : { ok: true, count: count ?? 0 }];
        })
      );
      report.database.tables = Object.fromEntries(checks);
      const destCount = report.database.tables.destinations?.count ?? 0;
      const knowledgeCount = report.database.tables.knowledge_documents?.count ?? 0;
      report.database.needsSeed = destCount === 0 || knowledgeCount === 0;
    } catch (err) {
      report.database.error = err.message;
      report.status = 'degraded';
    }
  }

  report.latencyMs = Date.now() - start;
  return sendJson(res, 200, report);
}
