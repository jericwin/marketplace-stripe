import "server-only";
import { getStripe } from "./stripe";
import { getSupabaseAdmin } from "./supabase-admin";

export type CardPaymentsStatus = "active" | "pending" | "restricted" | "unsupported";

export type Seller = {
  email: string;
  stripe_account_id: string;
  card_payments: CardPaymentsStatus;
};

const COLUMNS = "email, stripe_account_id, card_payments";

export async function findSellerByEmail(email: string): Promise<Seller | null> {
  const { data, error } = await getSupabaseAdmin().from("sellers").select(COLUMNS).eq("email", email).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function findSellerByAccount(accountId: string): Promise<Seller | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("sellers")
    .select(COLUMNS)
    .eq("stripe_account_id", accountId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/**
 * Asks Stripe whether the account can take card payments yet and saves the answer.
 * Accounts this app didn't create are ignored (the sandbox is shared).
 */
export async function refreshSeller(accountId: string): Promise<Seller | null> {
  const known = await findSellerByAccount(accountId);
  if (!known) return null;

  const account = await getStripe().v2.core.accounts.retrieve(accountId, { include: ["configuration.merchant"] });
  const status = (account.configuration?.merchant?.capabilities?.card_payments?.status ?? "pending") as CardPaymentsStatus;
  if (status === known.card_payments) return known;

  const { data, error } = await getSupabaseAdmin()
    .from("sellers")
    .update({ card_payments: status, updated_at: new Date().toISOString() })
    .eq("stripe_account_id", accountId)
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export function canSell(seller: Seller | null): seller is Seller {
  return seller?.card_payments === "active";
}
