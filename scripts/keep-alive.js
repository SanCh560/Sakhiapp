/**
 * Standalone Supabase Keep-Alive Script
 *
 * Run locally: node --env-file=.env scripts/keep-alive.js
 * Or with SUPABASE_URL and SUPABASE_ANON_KEY set in environment.
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL/VITE_SUPABASE_URL or SUPABASE_ANON_KEY/VITE_SUPABASE_ANON_KEY.');
  console.error('   Run with: node --env-file=.env scripts/keep-alive.js');
  process.exit(1);
}

console.log(`🔄 [Supabase Keep-Alive] Initiating database ping to ${new URL(supabaseUrl).host}...`);
const startTime = Date.now();

try {
  const supabase = createClient(supabaseUrl, supabaseKey);
  const tables = ['destinations', 'accommodations', 'places_of_interest', 'knowledge_documents', 'trips'];
  const results = await Promise.all(
    tables.map(async (table) => {
      const res = await supabase.from(table).select('*', { count: 'exact', head: true });
      return [table, res.error ? res.error.message : `${res.count ?? 0} rows`];
    })
  );

  const durationMs = Date.now() - startTime;
  console.log(`✅ [Supabase Keep-Alive] Database ping succeeded in ${durationMs}ms!`);
  for (const [table, status] of results) {
    console.log(`   - ${table}: ${status}`);
  }
  console.log('🎉 Supabase 7-day inactivity pause timer successfully reset!');
} catch (err) {
  console.error('❌ [Supabase Keep-Alive] Ping failed:', err.message);
  process.exit(1);
}
