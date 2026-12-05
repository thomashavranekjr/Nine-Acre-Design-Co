'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from './config';

let client: SupabaseClient | undefined;

/** The browser client. Every query runs as the signed-in person, so RLS decides what comes back. */
export function supabaseBrowser(): SupabaseClient {
  if (!supabaseConfigured) throw new Error('Supabase is not configured');
  return (client ??= createBrowserClient(SUPABASE_URL, SUPABASE_KEY));
}
