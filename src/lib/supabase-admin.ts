import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./supabase";

let admin: SupabaseClient | undefined;

/**
 * Server-only client with the Supabase secret key. It is the only thing that can
 * touch `sellers` and `orders` or mark a listing sold; the browser never sees it.
 */
export function getSupabaseAdmin(): SupabaseClient {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !key) throw new Error("Supabase is not configured: set SUPABASE_SECRET_KEY.");
  admin ??= createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}
