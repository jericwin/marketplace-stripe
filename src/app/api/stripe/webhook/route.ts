import type Stripe from "stripe";
import { notifySale } from "@/lib/email";
import { getListing } from "@/lib/listings";
import { findSellerByEmail, refreshSeller } from "@/lib/sellers";
import { APP_TAG, getStripe } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/**
 * Stripe webhook (a Connect endpoint, so it hears events from sellers' accounts).
 *
 * - checkout.session.completed: record the order and mark the listing Sold.
 * - account.updated: refresh whether the seller can take card payments.
 *
 * The sandbox is shared with other developers, so events for accounts or
 * listings this app doesn't know are acknowledged and ignored.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Webhook not configured", { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") await recordOrder(event.data.object, event.account);
    if (event.type === "account.updated" && event.account) await refreshSeller(event.account);
  } catch (error) {
    // A 500 makes Stripe retry later, which is what we want for a database hiccup.
    console.error(`Webhook ${event.type} ${event.id} failed:`, error);
    return new Response("Handler failed", { status: 500 });
  }

  return Response.json({ received: true });
}

async function recordOrder(session: Stripe.Checkout.Session, accountId: string | undefined) {
  const listingId = session.metadata?.listing_id;
  if (session.metadata?.app !== APP_TAG || !listingId || !accountId) return;
  if (session.payment_status !== "paid") return;

  const listing = await getListing(listingId);
  const seller = listing ? await findSellerByEmail(listing.seller_email) : null;
  if (!listing || seller?.stripe_account_id !== accountId) return; // not one of ours

  const db = getSupabaseAdmin();
  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  const amount = session.amount_total ?? 0;
  const fee = Number(session.metadata?.fee ?? NaN);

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
      },
      { onConflict: "checkout_session_id", ignoreDuplicates: true },
    )
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!order) return; // a retry of an event we already handled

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
    // Two buyers checked out at once and this one paid second: give the money back.
    if (paymentIntent) {
      await getStripe().refunds.create(
        { payment_intent: paymentIntent, refund_application_fee: true, reason: "duplicate" },
        { stripeAccount: accountId },
      );
    }
    await db.from("orders").update({ status: "refunded" }).eq("id", order.id);
    return;
  }

  await notifySale({ listing, amount, buyerEmail: session.customer_details?.email ?? null });
}

async function applicationFeeOf(paymentIntentId: string | undefined, accountId: string): Promise<number> {
  if (!paymentIntentId) return 0;
  const intent = await getStripe().paymentIntents.retrieve(paymentIntentId, {}, { stripeAccount: accountId });
  return intent.application_fee_amount ?? 0;
}
