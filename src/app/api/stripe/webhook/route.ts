import type Stripe from "stripe";
import { fulfillCheckout } from "@/lib/fulfill";
import { refreshSeller } from "@/lib/sellers";
import { getStripe } from "@/lib/stripe";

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
    if (event.type === "checkout.session.completed" && event.account) {
      const outcome = await fulfillCheckout(event.data.object, event.account, "webhook");
      return Response.json({ received: true, ...outcome });
    }
    if (event.type === "account.updated" && event.account) await refreshSeller(event.account);
  } catch (error) {
    // A 500 makes Stripe retry later, which is what we want for a database hiccup.
    console.error(`Webhook ${event.type} ${event.id} failed:`, error);
    return new Response("Handler failed", { status: 500 });
  }

  return Response.json({ received: true });
}
