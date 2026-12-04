"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getListing } from "@/lib/listings";
import { getSaleState } from "@/lib/sales";
import { onboardingUrl } from "@/lib/onboarding";
import { findSellerByEmail, refreshSeller, type Seller } from "@/lib/sellers";
import { siteOrigin } from "@/lib/site";
import { APP_TAG, getStripe, platformFee, toCents } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const email = z.string().trim().toLowerCase().max(254).email("Enter the email you used on your listings.");

export type ConnectResult = { ok: false; error: string } | { ok: true; status: "connected"; email: string };

/**
 * "Connect with Stripe". Sellers are identified by the email on their listings.
 * New emails get a Stripe account and go straight into onboarding; unfinished ones
 * pick up where they left off. A finished account is never handed a new link here,
 * since its owner manages it by signing in to Stripe Express directly.
 */
export async function connectSeller(input: { email: string }): Promise<ConnectResult> {
  const parsed = email.safeParse(input.email);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const address = parsed.data;

  let seller: Seller | null;
  try {
    seller = await findSellerByEmail(address);
    if (seller) seller = (await refreshSeller(seller.stripe_account_id)) ?? seller;
  } catch (error) {
    console.error("Seller lookup failed:", error);
    return { ok: false, error: "We couldn't reach our database. Please try again." };
  }

  if (seller?.card_payments === "active") return { ok: true, status: "connected", email: address };

  let url: string;
  try {
    if (!seller) seller = await createSeller(address);
    url = await onboardingUrl(seller.stripe_account_id);
  } catch (error) {
    console.error("Stripe onboarding failed:", error);
    const message = error instanceof Error && "code" in error && error.code === "P0001" ? error.message : null;
    return { ok: false, error: message ?? "Stripe couldn't start onboarding right now. Please try again in a moment." };
  }

  redirect(url);
}

async function createSeller(address: string): Promise<Seller> {
  const account = await getStripe().v2.core.accounts.create({
    contact_email: address,
    display_name: address.split("@")[0].slice(0, 100),
    dashboard: "express", // Stripe Express: hosted onboarding plus a light payouts dashboard, no full Stripe login
    identity: { country: "us" },
    configuration: { merchant: { capabilities: { card_payments: { requested: true } } } },
    defaults: {
      currency: "usd",
      locales: ["en-US"],
      responsibilities: { fees_collector: "stripe", losses_collector: "stripe" },
    },
    metadata: { app: APP_TAG },
  });

  const { data, error } = await getSupabaseAdmin()
    .from("sellers")
    .insert({ email: address, stripe_account_id: account.id })
    .select("email, stripe_account_id, card_payments")
    .single();

  if (error?.code === "23505") {
    // Someone connected the same email a moment ago; use theirs and drop ours.
    await getStripe().v2.core.accounts.close(account.id, { applied_configurations: ["merchant"] }).catch(() => {});
    const existing = await findSellerByEmail(address);
    if (existing) return existing;
  }
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data;
}

export type BuyResult = { ok: false; error: string };

/** "Buy Now": a Stripe Checkout on the seller's own account, with our fee taken out. */
export async function buyNow(listingId: string): Promise<BuyResult> {
  if (!z.string().uuid().safeParse(listingId).success) return { ok: false, error: "That listing doesn't exist." };

  const listing = await getListing(listingId);
  if (!listing) return { ok: false, error: "That listing doesn't exist anymore." };

  const state = await getSaleState(listing);
  if (state.kind === "sold") return { ok: false, error: "Sorry, this item has just been sold." };
  if (state.kind !== "buyable") return { ok: false, error: "This item can't be bought online. Message the seller instead." };

  const seller = await findSellerByEmail(listing.seller_email);
  if (!seller) return { ok: false, error: "This item can't be bought online. Message the seller instead." };

  const origin = await siteOrigin();
  const amount = toCents(listing.price);

  let url: string | null;
  try {
    const session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: amount,
              product_data: {
                name: listing.title,
                images: [listing.image_url],
                description: `Pickup in ${listing.location}`,
              },
            },
          },
        ],
        payment_intent_data: {
          application_fee_amount: platformFee(amount),
          metadata: { app: APP_TAG, listing_id: listing.id },
        },
        metadata: { app: APP_TAG, listing_id: listing.id, fee: String(platformFee(amount)) },
        expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
        success_url: `${origin}/orders/success?listing=${listing.id}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/item/${listing.id}`,
      },
      { stripeAccount: seller.stripe_account_id },
    );
    url = session.url;
  } catch (error) {
    console.error("Checkout failed:", error);
    url = null;
  }

  if (!url) return { ok: false, error: "Checkout couldn't be opened. Please try again in a moment." };
  redirect(url);
}
