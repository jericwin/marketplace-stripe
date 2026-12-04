"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, Lock } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { buyNow } from "@/app/stripe-actions";

export function BuyButton({ listingId }: { listingId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function buy() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await buyNow(listingId); // redirects to Stripe Checkout on success
        if (result && !result.ok) setError(result.error);
      } catch (caught) {
        unstable_rethrow(caught);
        setError("Checkout couldn't be opened. Please try again.");
      }
    });
  }

  return (
    <div>
      <button
        type="button"
        onClick={buy}
        disabled={pending}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent text-[17px] font-semibold text-white hover:bg-accent-hover disabled:cursor-wait disabled:opacity-70"
      >
        {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
        {pending ? "Opening checkout…" : "Buy Now"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 rounded-lg bg-danger-wash px-3 py-2 text-[13px] text-danger">
          {error}
        </p>
      ) : (
        <p className="mt-1.5 flex items-center justify-center gap-1 text-[13px] text-muted">
          <Lock className="size-3.5" aria-hidden="true" /> Secure checkout with Stripe
        </p>
      )}
    </div>
  );
}
