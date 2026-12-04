import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CircleCheck, Clock, LoaderCircle, Receipt } from "lucide-react";
import { WaitForOrder } from "@/components/wait-for-order";
import { fulfillCheckout } from "@/lib/fulfill";
import { formatPrice } from "@/lib/format";
import { getListing } from "@/lib/listings";
import { findSellerByEmail } from "@/lib/sellers";
import { getStripe, PLATFORM_FEE_PERCENT } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const metadata: Metadata = { title: "Order confirmed", robots: { index: false } };

export default function SuccessPage({ searchParams }: PageProps<"/orders/success">) {
  return (
    <main className="flex flex-1 justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-[480px] rounded-xl bg-surface p-6 shadow-raised sm:p-8">
        <Suspense
          fallback={
            <p className="flex items-center gap-2 text-muted">
              <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> Confirming your payment…
            </p>
          }
        >
          <Confirmation searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

const money = (cents: number) => formatPrice(cents / 100);

async function Confirmation({ searchParams }: { searchParams: PageProps<"/orders/success">["searchParams"] }) {
  const { listing: listingParam, session_id } = await searchParams;
  if (typeof listingParam !== "string" || typeof session_id !== "string" || !session_id.startsWith("cs_")) notFound();

  const listing = await getListing(listingParam);
  const seller = listing ? await findSellerByEmail(listing.seller_email) : null;
  if (!listing || !seller) notFound();

  // The payment lives on the seller's Stripe account (a direct charge).
  const session = await getStripe()
    .checkout.sessions.retrieve(session_id, {}, { stripeAccount: seller.stripe_account_id })
    .catch(() => null);
  if (!session || session.metadata?.listing_id !== listing.id) notFound();

  // Normally Stripe's webhook has recorded the order by now. If it hasn't, record it
  // here from the session we just fetched from Stripe; it's idempotent either way.
  if (session.payment_status === "paid") await fulfillCheckout(session, seller.stripe_account_id, "checkout_return");

  const { data: order } = await getSupabaseAdmin()
    .from("orders")
    .select("id, status, created_at")
    .eq("checkout_session_id", session.id)
    .maybeSingle();

  const paid = session.payment_status === "paid";
  const total = session.amount_total ?? 0;
  const fee = Number(session.metadata?.fee ?? Math.round((total * PLATFORM_FEE_PERCENT) / 100));

  return (
    <>
      {paid ? (
        <CircleCheck className="size-12 text-success" aria-hidden="true" />
      ) : (
        <Clock className="size-12 text-[#b26b00]" aria-hidden="true" />
      )}
      <h1 className="mt-3 text-[24px] leading-tight font-bold">
        {order?.status === "refunded" ? "Sorry, someone bought it first" : paid ? "Payment successful" : "Payment processing"}
      </h1>
      <p className="mt-1 text-muted">
        {order?.status === "refunded"
          ? "Another buyer completed their payment a moment before you. Your payment has been refunded in full."
          : paid
            ? `Thanks for your purchase! Reply to the seller's email or message them to arrange pickup in ${listing.location}.`
            : "Your payment hasn't finished yet. This page will update when it does."}
      </p>

      <div className="mt-5 flex gap-3 rounded-lg border border-hairline p-3">
        <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-hairline">
          <Image src={listing.image_url} alt="" fill sizes="64px" className="object-cover" />
        </div>
        <div className="min-w-0">
          <Link href={`/item/${listing.id}`} className="line-clamp-2 font-semibold hover:underline">
            {listing.title}
          </Link>
          <p className="text-[13px] text-muted">Sold by {listing.seller_email}</p>
        </div>
      </div>

      <dl className="mt-4 space-y-1.5 text-[15px]">
        <Row label="Total paid" value={money(total)} strong />
        <Row label={`Marketplace fee (${PLATFORM_FEE_PERCENT}%)`} value={`− ${money(fee)}`} muted />
        <Row label="Seller receives" value={money(total - fee)} muted />
        {session.customer_details?.email && <Row label="Receipt sent to" value={session.customer_details.email} muted />}
      </dl>

      <div className="mt-5 rounded-lg bg-canvas p-3 text-[13px]" aria-live="polite">
        {order ? (
          <p className="flex items-center gap-2">
            <Receipt className="size-4 shrink-0 text-success" aria-hidden="true" />
            <span>
              Order <span className="font-mono font-semibold">#{order.id.slice(0, 8).toUpperCase()}</span>{" "}
              {order.status === "refunded" ? "refunded" : "saved · listing marked Sold"}
            </span>
          </p>
        ) : (
          <p className="flex items-center gap-2 text-muted">
            <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />
            Waiting for Stripe to confirm your order…
            <WaitForOrder />
          </p>
        )}
      </div>

      <Link href="/" className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-lg bg-accent font-semibold text-white hover:bg-accent-hover">
        Keep browsing
      </Link>
    </>
  );
}

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${muted ? "text-[13px] text-muted" : ""}`}>
      <dt>{label}</dt>
      <dd className={`text-right break-all ${strong ? "font-semibold" : ""}`}>{value}</dd>
    </div>
  );
}
