/**
 * Sakhi Supabase Client Configuration
 *
 * Provides PostgreSQL connectivity, Realtime Subscriptions,
 * Row Level Security (RLS), and pgvector RAG search via Supabase Cloud
 * or a self-hosted Supabase / PostgREST instance.
 */

import { createClient } from '@supabase/supabase-js';

const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : (typeof process !== 'undefined' ? process.env : {});
const SUPABASE_URL = (env?.VITE_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (env?.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
  SUPABASE_ANON_KEY &&
  !SUPABASE_URL.includes('xyzcompany') &&
  !SUPABASE_ANON_KEY.includes('placeholder')
);

// Create Supabase Client (safe placeholder prevents crash in pure local-first mode)
export const supabase = createClient(
  isSupabaseConfigured ? SUPABASE_URL : 'https://local-first.invalid',
  isSupabaseConfigured ? SUPABASE_ANON_KEY : 'local-first-mode'
);

/**
 * Utility helper to test live connection to Supabase PostgreSQL database
 */
export async function testSupabaseConnection() {
  if (!isSupabaseConfigured) {
    return { isConnected: false, mode: 'local-first', error: 'Supabase env vars not set; using local-first database.' };
  }
  try {
    const { data, error } = await supabase.from('destinations').select('id, city_name').limit(1);
    if (error) {
      return { isConnected: false, mode: 'fallback-local', error: error.message };
    }
    return { isConnected: true, mode: 'cloud', rowCount: data?.length ?? 0, data };
  } catch (err) {
    return { isConnected: false, mode: 'offline-local', error: err.message };
  }
}
