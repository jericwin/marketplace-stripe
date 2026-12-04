"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Search, X } from "lucide-react";

/**
 * Searches within the current category (or everything on the home page).
 * Keeps the query in the URL so results can be shared and survive a refresh.
 */
export function SearchBox({ basePath }: { basePath: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const current = searchParams.get("q") ?? "";
  const [value, setValue] = useState(current);

  // Follow the URL when it changes underneath us (back button, clicking a category).
  const [seen, setSeen] = useState(current);
  if (current !== seen) {
    setSeen(current);
    setValue(current);
  }

  function go(query: string) {
    const q = query.trim();
    router.push(q ? `${basePath}?q=${encodeURIComponent(q)}` : basePath);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    go(value);
  }

  return (
    <form role="search" onSubmit={submit} className="relative">
      <label htmlFor="marketplace-search" className="sr-only">
        Search Marketplace
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        id="marketplace-search"
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search Marketplace"
        maxLength={100}
        enterKeyHint="search"
        className="h-10 w-full rounded-full bg-canvas pr-9 pl-9 text-[15px] placeholder:text-muted focus:bg-surface focus:ring-2 focus:ring-accent focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            setValue("");
            if (current) go("");
          }}
          className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-hairline"
          aria-label="Clear search"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </form>
  );
}

/** Same footprint as the search box, for the static shell before the URL is known. */
export function SearchBoxFallback() {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <div className="flex h-10 w-full items-center rounded-full bg-canvas pl-9 text-[15px] text-muted">Search Marketplace</div>
    </div>
  );
}
