import "server-only";
import { connection } from "next/server";
import type { Listing } from "./listings";
import { canSell, findSellerByEmail } from "./sellers";
import { MIN_CHARGE_CENTS, toCents } from "./stripe";
import { getSupabaseAdmin } from "./supabase-admin";

export type SaleState =
  | { kind: "sold"; soldAt: string }
  | { kind: "buyable" }
  | { kind: "too-cheap" } // under Stripe's $0.50 minimum, e.g. free items
  | { kind: "seller-not-connected" };

/** Whether a listing can be bought right now. Always read fresh, never cached. */
export async function getSaleState(listing: Listing): Promise<SaleState> {
  await connection();

  const { data, error } = await getSupabaseAdmin().from("listings").select("sold_at").eq("id", listing.id).single();
  if (error) throw new Error(error.message);
  if (data.sold_at) return { kind: "sold", soldAt: data.sold_at };

  if (toCents(listing.price) < MIN_CHARGE_CENTS) return { kind: "too-cheap" };
  return canSell(await findSellerByEmail(listing.seller_email)) ? { kind: "buyable" } : { kind: "seller-not-connected" };
}
