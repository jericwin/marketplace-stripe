import Link from "next/link";
import { CreditCard, Plus, Store } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 bg-surface shadow-card">
      <div className="flex h-14 items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 rounded-lg pr-2" aria-label="Marketplace home">
          <span className="grid size-10 place-items-center rounded-full bg-accent text-white">
            <Store className="size-5" strokeWidth={2.25} aria-hidden="true" />
          </span>
          <span className="text-[20px] font-bold tracking-[-0.01em]">Marketplace</span>
        </Link>

        <div className="flex items-center gap-2">
        <Link
          href="/sell"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[15px] font-semibold text-ink transition-colors hover:bg-hover lg:hidden"
          aria-label="Get paid with Stripe"
        >
          <CreditCard className="size-5" aria-hidden="true" />
          <span className="hidden sm:inline">Get paid</span>
        </Link>
        <Link
          href="/create"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent-wash px-3 text-[15px] font-semibold text-accent transition-colors hover:bg-[#dbeafe]"
        >
          <Plus className="size-5" strokeWidth={2.5} aria-hidden="true" />
          <span className="hidden sm:inline">Create new listing</span>
          <span className="sm:hidden">Sell</span>
        </Link>
        </div>
      </div>
    </header>
  );
}
