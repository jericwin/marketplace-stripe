"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, Plus, Store } from "lucide-react";
import { Suspense, useEffect, useRef } from "react";
import { CATEGORIES } from "@/lib/categories";
import { SearchBox, SearchBoxFallback } from "./search-box";

function useActiveCategory(): string | null {
  const pathname = usePathname();
  const match = pathname.match(/^\/category\/([^/]+)/);
  return match ? match[1] : null;
}

/** Search scopes to the open category, like it does on the big marketplaces. */
function useSearchBase(): string {
  const active = useActiveCategory();
  return active ? `/category/${active}` : "/";
}

function Search() {
  const base = useSearchBase();
  return (
    <Suspense fallback={<SearchBoxFallback />}>
      <SearchBox basePath={base} />
    </Suspense>
  );
}

/** Desktop: the left rail with search, "Browse all", the sell button and every category. */
export function Sidebar() {
  const active = useActiveCategory();

  return (
    <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-[340px] shrink-0 flex-col overflow-y-auto bg-surface [scrollbar-width:thin] shadow-[1px_0_0_var(--color-hairline)] lg:flex">
      <div className="px-4 pt-4 pb-2">
        <p className="text-[24px] font-bold tracking-[-0.01em]">Marketplace</p>
        <div className="mt-3">
          <Search />
        </div>
      </div>

      <nav aria-label="Marketplace" className="px-2">
        <Link
          href="/"
          aria-current={active === null ? "page" : undefined}
          className="group flex items-center gap-3 rounded-lg px-2 py-2 font-semibold hover:bg-hover aria-[current=page]:bg-hover"
        >
          <span className="grid size-9 place-items-center rounded-full bg-chip text-ink group-aria-[current=page]:bg-accent group-aria-[current=page]:text-white">
            <Store className="size-5" aria-hidden="true" />
          </span>
          Browse all
        </Link>

        <Link
          href="/create"
          className="mx-2 my-3 flex h-9 items-center justify-center gap-1.5 rounded-lg bg-accent-wash font-semibold text-accent hover:bg-[#dbeafe]"
        >
          <Plus className="size-5" strokeWidth={2.5} aria-hidden="true" />
          Create new listing
        </Link>

        <Link
          href="/sell"
          className="group mb-2 flex items-center gap-3 rounded-lg px-2 py-2 font-semibold hover:bg-hover"
        >
          <span className="grid size-9 place-items-center rounded-full bg-chip text-ink">
            <CreditCard className="size-5" aria-hidden="true" />
          </span>
          Get paid with Stripe
        </Link>

        <div className="mx-2 border-t border-hairline" />
        <h2 className="px-2 pt-3 pb-1 text-[17px] font-semibold">Categories</h2>

        <ul className="pb-4">
          {CATEGORIES.map(({ slug, label, icon: Icon }) => (
            <li key={slug}>
              <Link
                href={`/category/${slug}`}
                aria-current={active === slug ? "page" : undefined}
                className="group flex items-center gap-3 rounded-lg px-2 py-1.5 font-medium hover:bg-hover aria-[current=page]:bg-hover"
              >
                <span className="grid size-9 place-items-center rounded-full bg-chip text-ink group-aria-[current=page]:bg-accent group-aria-[current=page]:text-white">
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

/** Phones and tablets: search on top, categories as a swipeable row of tabs. */
export function MobileCategoryBar() {
  const active = useActiveCategory();
  const row = useRef<HTMLElement>(null);

  // Keep the selected tab in view, e.g. after opening "Toys & Games" from a link.
  useEffect(() => {
    const current = row.current?.querySelector<HTMLElement>("[aria-current=page]");
    const container = row.current;
    if (!current || !container) return;
    container.scrollTo({ left: current.offsetLeft - (container.clientWidth - current.offsetWidth) / 2 });
  }, [active]);
  const tab =
    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold whitespace-nowrap bg-chip text-ink hover:bg-hairline aria-[current=page]:bg-accent-wash aria-[current=page]:text-accent";

  return (
    <div className="border-b border-hairline bg-surface lg:hidden">
      <div className="px-4 pt-3">
        <Search />
      </div>
      <nav ref={row} aria-label="Categories" className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3">
        <Link href="/" aria-current={active === null ? "page" : undefined} className={tab}>
          Browse all
        </Link>
        {CATEGORIES.map(({ slug, label, icon: Icon }) => (
          <Link key={slug} href={`/category/${slug}`} aria-current={active === slug ? "page" : undefined} className={tab}>
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
