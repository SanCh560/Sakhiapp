/**
 * Vercel Serverless Function: Supabase Keep-Alive Ping
 *
 * Scheduled via Vercel Cron (vercel.json) every 24 hours.
 * Executes lightweight queries against Supabase PostgreSQL to keep
 * the project active and prevent the 7-day free-tier inactivity pause.
 */

import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig, sendJson } from './_lib/gemini.js';

export default async function handler(req, res) {
  const startTime = Date.now();

  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers?.authorization || (typeof req.headers?.get === 'function' ? req.headers.get('authorization') : null);

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return sendJson(res, 401, {
      success: false,
      error: 'Unauthorized: Invalid or missing Bearer token in Authorization header'
    });
  }

  const { url: supabaseUrl, key: supabaseKey, isConfigured } = getSupabaseConfig();

  if (!isConfigured) {
    return sendJson(res, 200, {
      success: false,
      skipped: true,
      message: 'Supabase environment variables are not configured; app is running in local-first mode.',
      timestamp: new Date().toISOString()
    });
  }

  const queryResults = {};
  const tablesToPing = ['destinations', 'accommodations', 'places_of_interest', 'knowledge_documents', 'trips'];

  try {
    const supabase = createClient(supabaseUrl, supabaseKey);

    await Promise.all(
      tablesToPing.map(async (table) => {
        const resTable = await supabase.from(table).select('*', { count: 'exact', head: true });
        queryResults[table] = {
          count: resTable.count ?? 0,
          status: resTable.error ? `Error: ${resTable.error.message}` : 'OK'
        };
      })
    );

    const durationMs = Date.now() - startTime;
    const host = new URL(supabaseUrl).host;

    return sendJson(res, 200, {
      success: true,
      message: 'Supabase keep-alive ping executed successfully. Database is warm and active.',
      timestamp: new Date().toISOString(),
      executionDurationMs: durationMs,
      targetSupabaseHost: host,
      queries: queryResults
    });
  } catch (err) {
    return sendJson(res, 500, {
      success: false,
      error: err.message,
      timestamp: new Date().toISOString(),
      executionDurationMs: Date.now() - startTime
    });
  }
}
