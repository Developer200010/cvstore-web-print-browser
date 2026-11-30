import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Trusted server-only client for migrations and controlled admin operations.
 * Do not import this module from Client Components or expose its key publicly.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Missing Supabase server environment variables");
  }

  return createSupabaseClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
