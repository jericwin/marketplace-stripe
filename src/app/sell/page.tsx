import type { Metadata } from "next";
import { Suspense } from "react";
import { ConnectForm } from "@/components/connect-form";
import { ConnectSteps } from "@/components/connect-steps";

export const metadata: Metadata = { title: "Get paid with Stripe" };

export default function SellPage() {
  return (
    <main className="flex flex-1 justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-[480px] rounded-xl bg-surface p-6 shadow-raised sm:p-8">
        <p className="text-[13px] font-semibold text-[#635bff]">Seller payouts</p>
        <h1 className="mt-1 text-[24px] leading-tight font-bold">Get paid for your listings</h1>
        <p className="mt-2 text-muted">
          Connect a Stripe account and buyers can pay for your items online. No account here, just the email you list
          with.
        </p>

        <div className="mt-6">
          <ConnectSteps />
        </div>

        <div className="mt-6 border-t border-hairline pt-6">
          <Suspense fallback={<div className="h-[148px]" />}>
            <ConnectForm />
          </Suspense>
        </div>

        <p className="mt-4 text-center text-[13px] text-muted">
          This marketplace runs in Stripe&apos;s test mode. Use Stripe&apos;s test data during onboarding; no real money
          moves.
        </p>
      </div>
    </main>
  );
}
