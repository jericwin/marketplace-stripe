import "server-only";
import Stripe from "stripe";
import { PLATFORM_FEE_PERCENT } from "./fees";

let client: Stripe | undefined;

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured: set STRIPE_SECRET_KEY.");
  client ??= new Stripe(key, { appInfo: { name: "Marketplace (Jeric Punay)" } });
  return client;
}

export { PLATFORM_FEE_PERCENT };

/** Stripe's smallest USD charge. Cheaper items (and free ones) are arranged by message. */
export const MIN_CHARGE_CENTS = 50;

export function toCents(price: number): number {
  return Math.round(price * 100);
}

export function platformFee(cents: number): number {
  return Math.round((cents * PLATFORM_FEE_PERCENT) / 100);
}

/**
 * The Stripe sandbox is shared with other developers, so every Checkout this app
 * creates is tagged; webhook events without the tag belong to someone else.
 */
export const APP_TAG = "jeric-marketplace";
