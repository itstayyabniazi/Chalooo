import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Both values are safe to ship in the app: the publishable key only allows what
// the Row Level Security rules allow. They live in .env.local (never committed).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Null until .env.local has the Supabase URL and key; the app then runs on sample data. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null
