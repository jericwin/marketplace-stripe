import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { getSupabase } from "./supabase";

export type Listing = {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  seller_email: string;
  image_url: string;
  location: string;
  created_at: string;
  /** Present on search results; the listing page reads it fresh instead. */
  sold_at?: string | null;
};

export type SearchResult = { ok: true; listings: Listing[] } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalize(row: Listing): Listing {
  // Postgres numerics arrive as strings or numbers depending on the path; always use numbers.
  return { ...row, price: Number(row.price) };
}

/** Listings newest first, optionally filtered by category and keywords. Always fresh. */
export async function searchListings(options: {
  search?: string;
  category?: string;
}): Promise<SearchResult> {
  await connection();

  try {
    const { data, error } = await getSupabase().rpc("search_listings", {
      search: options.search?.trim() || null,
      cat: options.category ?? null,
    });
    if (error) return { ok: false, message: error.message };
    return { ok: true, listings: (data as Listing[]).map(normalize) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not reach the database." };
  }
}

/**
 * One listing by id. Listings can't be edited, so each one is cached and shared
 * across requests instead of hitting the database on every page view.
 */
export async function getListing(id: string): Promise<Listing | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(`listing:${id}`);

  if (!UUID.test(id)) return null;

  const { data, error } = await getSupabase()
    .from("listings")
    .select("id, title, description, price, category, seller_email, image_url, location, created_at")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? normalize(data as Listing) : null;
}
