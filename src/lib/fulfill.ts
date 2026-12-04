import "server-only";
import type Stripe from "stripe";
import { notifySale } from "./email";
import { getListing } from "./listings";
import { findSellerByEmail } from "./sellers";
import { APP_TAG, getStripe } from "./stripe";
import { getSupabaseAdmin } from "./supabase-admin";

/** How the order was confirmed: Stripe's webhook, or the buyer's return from Checkout. */
export type ConfirmedVia = "webhook" | "checkout_return";

export type Fulfillment =
  | { result: "ignored" } // not one of ours, or not paid yet
  | { result: "duplicate" } // already recorded
  | { result: "sold" }
  | { result: "refunded" }; // someone else paid first

/**
 * Records a paid Checkout as an order and marks the listing Sold. Safe to call
 * more than once for the same Checkout: the database keeps one order per session.
 * `session` must come from Stripe itself (a verified webhook or an API call).
 */
export async function fulfillCheckout(
  session: Stripe.Checkout.Session,
  accountId: string,
  via: ConfirmedVia,
): Promise<Fulfillment> {
  const listingId = session.metadata?.listing_id;
  if (session.metadata?.app !== APP_TAG || !listingId) return { result: "ignored" };
  if (session.payment_status !== "paid") return { result: "ignored" };

  const listing = await getListing(listingId);
  const seller = listing ? await findSellerByEmail(listing.seller_email) : null;
  if (!listing || seller?.stripe_account_id !== accountId) return { result: "ignored" };

  const db = getSupabaseAdmin();
  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  const amount = session.amount_total ?? 0;
  const fee = Number(session.metadata?.fee);

  const { data: order, error } = await db
    .from("orders")
    .upsert(
      {
        listing_id: listing.id,
        seller_email: listing.seller_email,
        stripe_account_id: accountId,
        checkout_session_id: session.id,
        payment_intent_id: paymentIntent ?? null,
        buyer_email: session.customer_details?.email ?? null,
        amount_total: amount,
        application_fee: Number.isFinite(fee) ? fee : await applicationFeeOf(paymentIntent, accountId),
        currency: session.currency ?? "usd",
        status: "paid",
        confirmed_via: via,
      },
      { onConflict: "checkout_session_id", ignoreDuplicates: true },
    )
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!order) return { result: "duplicate" };

  // Only the first payment wins the item.
  const { data: sold, error: soldError } = await db
    .from("listings")
    .update({ sold_at: new Date().toISOString() })
    .eq("id", listing.id)
    .is("sold_at", null)
    .select("id")
    .maybeSingle();
  if (soldError) throw new Error(soldError.message);

  if (!sold) {
    // Two buyers checked out at once and this one paid second: give the money back, fee included.
    if (paymentIntent) {
      await getStripe().refunds.create(
        { payment_intent: paymentIntent, refund_application_fee: true, reason: "duplicate" },
        { stripeAccount: accountId },
      );
    }
    await db.from("orders").update({ status: "refunded" }).eq("id", order.id);
    return { result: "refunded" };
  }

  await notifySale({ listing, amount, buyerEmail: session.customer_details?.email ?? null });
  return { result: "sold" };
}

async function applicationFeeOf(paymentIntentId: string | undefined, accountId: string): Promise<number> {
  if (!paymentIntentId) return 0;
  const intent = await getStripe().paymentIntents.retrieve(paymentIntentId, {}, { stripeAccount: accountId });
  return intent.application_fee_amount ?? 0;
}
