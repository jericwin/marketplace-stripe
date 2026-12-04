import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// NEXT_PUBLIC_ variables are inlined at build time, so they must be read with literal names.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

export const PHOTO_BUCKET = "listing-images";
export const PHOTO_URL_PREFIX = `${SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/`;

let browserClient: SupabaseClient | undefined;

/**
 * There is no login, so one anonymous client is enough. Row Level Security in the
 * database decides what it may read and write. The browser shares one instance.
 */
export function getSupabase(): SupabaseClient {
  if (!SUPABASE_URL || !key) {
    throw new Error(
      "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }

  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  if (typeof window === "undefined") return createClient(SUPABASE_URL, key, options);

  browserClient ??= createClient(SUPABASE_URL, key, options);
  return browserClient;
}
