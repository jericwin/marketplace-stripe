import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { refreshSeller } from "@/lib/sellers";
import { MIN_CHARGE_CENTS } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const metadata: Metadata = { title: "Stripe setup" };

export default function ReturnPage({ searchParams }: PageProps<"/sell/return">) {
  return (
    <main className="flex flex-1 justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-[480px] rounded-xl bg-surface p-6 shadow-raised sm:p-8">
        <Suspense
          fallback={
            <p className="flex items-center gap-2 text-muted">
              <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> Checking your Stripe account…
            </p>
          }
        >
          <Status searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Status({ searchParams }: { searchParams: PageProps<"/sell/return">["searchParams"] }) {
  const { account } = await searchParams;
  const accountId = typeof account === "string" && /^acct_[A-Za-z0-9]+$/.test(account) ? account : null;
  const seller = accountId ? await refreshSeller(accountId) : null;

  if (!seller) {
    return (
      <>
        <h1 className="text-[20px] font-bold">We couldn&apos;t find that Stripe account</h1>
        <p className="mt-1 text-muted">Start again from the Connect with Stripe page.</p>
        <Link href="/sell" className="mt-5 inline-flex h-10 items-center rounded-lg bg-accent px-4 font-semibold text-white hover:bg-accent-hover">
          Connect with Stripe
        </Link>
      </>
    );
  }

  if (seller.card_payments !== "active") {
    return (
      <>
        <CircleAlert className="size-10 text-[#b26b00]" aria-hidden="true" />
        <h1 className="mt-3 text-[20px] font-bold">Your Stripe setup isn&apos;t finished</h1>
        <p className="mt-1 text-muted">
          Stripe still needs a few details before {seller.email} can accept payments
          {seller.card_payments === "pending" ? ", or it's still reviewing them. This usually takes a moment." : "."}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <a
            href={`/sell/refresh?account=${seller.stripe_account_id}`}
            className="inline-flex h-10 items-center rounded-lg bg-[#635bff] px-4 font-semibold text-white hover:bg-[#5249e8]"
          >
            Continue with Stripe
          </a>
          <Link
            href={`/sell/return?account=${seller.stripe_account_id}`}
            className="inline-flex h-10 items-center rounded-lg bg-chip px-4 font-semibold hover:bg-hairline"
          >
            Check again
          </Link>
        </div>
      </>
    );
  }

  const { count } = await getSupabaseAdmin()
    .from("listings")
    .select("id", { count: "exact", head: true })
    .eq("seller_email", seller.email)
    .is("sold_at", null)
    .gte("price", MIN_CHARGE_CENTS / 100); // free items have no Buy Now button

  return (
    <>
      <CircleCheck className="size-10 text-success" aria-hidden="true" />
      <h1 className="mt-3 text-[20px] font-bold">You&apos;re ready to get paid</h1>
      <p className="mt-1 text-muted">
        Stripe is connected for <span className="font-semibold text-ink">{seller.email}</span>.{" "}
        {count
          ? `Your ${count} ${count === 1 ? "listing now has" : "listings now have"} a Buy Now button.`
          : "Every listing you post with this email will have a Buy Now button."}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/" className="inline-flex h-10 items-center rounded-lg bg-accent px-4 font-semibold text-white hover:bg-accent-hover">
          See your listings
        </Link>
        <Link href="/create" className="inline-flex h-10 items-center rounded-lg bg-chip px-4 font-semibold hover:bg-hairline">
          Create new listing
        </Link>
      </div>
    </>
  );
}
