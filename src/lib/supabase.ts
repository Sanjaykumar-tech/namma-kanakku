import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseKey.includes('your-anon-public-key') &&
    !supabaseKey.includes('your-publishable-or-anon-key')
);

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseKey) return null;
  if (!client) {
    client = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

/**
 * Checks whether the core database schema tables have been created in Supabase.
 */
export async function checkSchemaReady(): Promise<{ ready: boolean; message?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { ready: false, message: 'Supabase not configured.' };
  const { error } = await sb.from('families').select('id').limit(1);
  if (error) {
    return {
      ready: false,
      message: error.message || 'Database tables not found. Run SQL migrations in Supabase SQL Editor.',
    };
  }
  return { ready: true };
}
