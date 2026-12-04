// Registers this app's webhook endpoint with Stripe. Run once:
//   node --env-file=.env.local scripts/create-webhook.mjs https://your-app.vercel.app
// It prints the signing secret; save it as STRIPE_WEBHOOK_SECRET in .env.local and in Vercel.
import Stripe from "stripe";

const site = process.argv[2];
if (!site?.startsWith("https://")) {
  console.error("Usage: node --env-file=.env.local scripts/create-webhook.mjs https://your-app.vercel.app");
  process.exit(1);
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const endpoint = await stripe.webhookEndpoints.create({
  url: new URL("/api/stripe/webhook", site).toString(),
  connect: true, // payments happen on sellers' connected accounts (direct charges)
  enabled_events: ["checkout.session.completed", "account.updated"],
  description: "Marketplace (Jeric Punay)",
});

console.log("Endpoint:", endpoint.id, endpoint.url);
console.log("Signing secret:", endpoint.secret);
