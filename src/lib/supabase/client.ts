import { createBrowserClient } from "@supabase/ssr";

/** Supabase client for Client Components. Never use the service-role key here. */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Missing Supabase public environment variables");
  }

  return createBrowserClient(url, key);
}
