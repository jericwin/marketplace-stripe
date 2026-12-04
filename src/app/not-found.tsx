import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main className="grid flex-1 place-items-center px-6 py-16 text-center">
      <div className="flex flex-col items-center">
        <span className="grid size-16 place-items-center rounded-full bg-chip text-muted">
          <SearchX className="size-8" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-[20px] font-bold">This page isn&apos;t available</h1>
        <p className="mt-1 max-w-sm text-muted">The listing may have been removed, or the link is wrong.</p>
        <Link
          href="/"
          className="mt-5 inline-flex h-9 items-center rounded-lg bg-accent px-4 font-semibold text-white hover:bg-accent-hover"
        >
          Browse Marketplace
        </Link>
      </div>
    </main>
  );
}
