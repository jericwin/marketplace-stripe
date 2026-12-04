import Link from "next/link";
import { PackageSearch, Plus, TriangleAlert } from "lucide-react";
import { findCategory } from "@/lib/categories";
import { searchListings } from "@/lib/listings";
import { ListingCard } from "./listing-card";

const GRID = "grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5";

function heading(search: string, categoryLabel?: string) {
  if (search) return categoryLabel ? `Results for “${search}” in ${categoryLabel}` : `Results for “${search}”`;
  return categoryLabel ?? "Today's picks";
}

/** The listings for the home page or a category, newest first, filtered by `search`. */
export async function ListingGrid({ search, category }: { search: string; category?: string }) {
  const label = category ? findCategory(category)?.label : undefined;
  const result = await searchListings({ search, category });
  const title = heading(search, label);

  if (!result.ok) {
    return (
      <section>
        <h1 className="text-[20px] font-bold">{title}</h1>
        <div role="alert" className="mt-4 flex items-start gap-3 rounded-lg bg-danger-wash p-4 text-danger">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <p>Listings couldn&apos;t be loaded right now. Please refresh the page in a moment.</p>
        </div>
      </section>
    );
  }

  const { listings } = result;

  return (
    <section>
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-[20px] font-bold">{title}</h1>
        {listings.length > 0 && (
          <p className="shrink-0 text-[13px] text-muted">
            {listings.length} {listings.length === 1 ? "listing" : "listings"}
          </p>
        )}
      </div>

      {listings.length === 0 ? (
        <Empty search={search} categoryLabel={label} />
      ) : (
        <ul className={`${GRID} mt-4`}>
          {listings.map((listing, index) => (
            <li key={listing.id}>
              <ListingCard listing={listing} priority={index < 4} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Empty({ search, categoryLabel }: { search: string; categoryLabel?: string }) {
  return (
    <div className="mt-4 flex flex-col items-center rounded-lg bg-surface px-6 py-14 text-center shadow-card">
      <span className="grid size-14 place-items-center rounded-full bg-chip text-muted">
        <PackageSearch className="size-7" aria-hidden="true" />
      </span>
      <p className="mt-4 text-[17px] font-semibold">
        {search ? "No matches" : categoryLabel ? `Nothing in ${categoryLabel} yet` : "No listings yet"}
      </p>
      <p className="mt-1 max-w-sm text-muted">
        {search
          ? "Try fewer or different words, or check the spelling."
          : "Be the first to sell something here. It takes about a minute."}
      </p>
      <Link
        href="/create"
        className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 font-semibold text-white hover:bg-accent-hover"
      >
        <Plus className="size-5" strokeWidth={2.5} aria-hidden="true" />
        Create new listing
      </Link>
    </div>
  );
}

/** Same shape as the grid, shown while listings load. */
export function ListingGridSkeleton({ label }: { label?: string }) {
  return (
    <section aria-busy="true" aria-label="Loading listings">
      {label ? (
        <h1 className="text-[20px] font-bold">{label}</h1>
      ) : (
        <div className="h-6 w-40 animate-pulse rounded bg-hairline" />
      )}
      <ul className={`${GRID} mt-4`}>
        {Array.from({ length: 10 }, (_, i) => (
          <li key={i}>
            <div className="aspect-square animate-pulse rounded-lg bg-hairline" />
            <div className="mt-2.5 h-4 w-16 animate-pulse rounded bg-hairline" />
            <div className="mt-2 h-3.5 w-full animate-pulse rounded bg-hairline" />
            <div className="mt-1.5 h-3 w-24 animate-pulse rounded bg-hairline" />
          </li>
        ))}
      </ul>
    </section>
  );
}
