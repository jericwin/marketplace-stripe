import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CircleCheck, MapPin, Tag, X } from "lucide-react";
import { CopyLink } from "@/components/copy-link";
import { MessageSeller } from "@/components/message-seller";
import { findCategory } from "@/lib/categories";
import { formatListedAgo, formatPrice } from "@/lib/format";
import { getListing, type Listing } from "@/lib/listings";

export async function generateMetadata({ params }: PageProps<"/item/[id]">): Promise<Metadata> {
  const listing = await getListing((await params).id);
  if (!listing) return { title: "Listing not found" };

  const summary = `${formatPrice(listing.price)} · ${listing.location}`;
  return {
    title: listing.title,
    description: listing.description ? `${summary}. ${listing.description.slice(0, 150)}` : summary,
    openGraph: { title: listing.title, description: summary, images: [listing.image_url] },
  };
}

export default function ItemPage({ params, searchParams }: PageProps<"/item/[id]">) {
  return (
    <Suspense fallback={<ItemSkeleton />}>
      <Item params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function listedAgo(createdAt: string): Promise<string> {
  await connection(); // "how long ago" depends on the moment of the request
  return formatListedAgo(createdAt, Date.now());
}

async function Item({ params, searchParams }: PageProps<"/item/[id]">) {
  const [{ id }, { posted }] = await Promise.all([params, searchParams]);
  const listing = await getListing(id);
  if (!listing) notFound();

  const category = findCategory(listing.category);
  const ago = await listedAgo(listing.created_at);

  return (
    <main className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-none lg:flex-row">
      <PhotoStage listing={listing} />

      <div className="w-full shrink-0 overflow-y-auto bg-surface lg:w-[380px] lg:shadow-[-1px_0_0_var(--color-hairline)]">
        <div className="space-y-4 p-4">
          {posted === "1" && (
            <div role="status" className="rounded-lg bg-[#e7f6ec] p-3 text-[#1b5e33]">
              <p className="flex items-center gap-2 font-semibold">
                <CircleCheck className="size-5" aria-hidden="true" />
                Your listing is live
              </p>
              <p className="mt-1 text-[13px]">
                Messages from buyers are saved here and emailed to {listing.seller_email}.
              </p>
            </div>
          )}

          <div>
            <h1 className="text-[24px] leading-tight font-bold break-words">{listing.title}</h1>
            <p className="mt-1 text-[20px] font-semibold">{formatPrice(listing.price)}</p>
            <p className="mt-1 text-[13px] text-muted">
              Listed {ago} in {listing.location}
            </p>
          </div>

          <div className="flex gap-2">
            <CopyLink />
          </div>

          <section className="border-t border-hairline pt-4">
            <h2 className="text-[17px] font-semibold">Details</h2>
            <dl className="mt-2 space-y-2">
              <div className="flex items-center gap-2">
                <Tag className="size-4 shrink-0 text-muted" aria-hidden="true" />
                <dt className="sr-only">Category</dt>
                <dd>
                  <Link href={`/category/${listing.category}`} className="text-accent hover:underline">
                    {category?.label ?? listing.category}
                  </Link>
                </dd>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="size-4 shrink-0 text-muted" aria-hidden="true" />
                <dt className="sr-only">Location</dt>
                <dd>{listing.location}</dd>
              </div>
            </dl>
            {listing.description ? (
              <p className="mt-3 break-words whitespace-pre-line">{listing.description}</p>
            ) : (
              <p className="mt-3 text-muted">The seller didn&apos;t add a description.</p>
            )}
          </section>

          <section className="border-t border-hairline pt-4">
            <h2 className="text-[17px] font-semibold">Seller information</h2>
            <div className="mt-2 flex items-center gap-3">
              <span
                className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-wash text-[17px] font-semibold text-accent uppercase"
                aria-hidden="true"
              >
                {listing.seller_email[0]}
              </span>
              <a href={`mailto:${listing.seller_email}`} className="min-w-0 truncate font-semibold hover:underline">
                {listing.seller_email}
              </a>
            </div>
          </section>

          <MessageSeller listingId={listing.id} />
        </div>
      </div>
    </main>
  );
}

function PhotoStage({ listing }: { listing: Listing }) {
  return (
    <div className="relative aspect-square max-h-[75vh] w-full shrink-0 overflow-hidden bg-black lg:aspect-auto lg:h-full lg:max-h-none lg:flex-1">
      {/* The same photo, blurred, fills the letterbox around a portrait or landscape picture. */}
      <Image
        src={listing.image_url}
        alt=""
        fill
        sizes="10vw"
        className="scale-110 object-cover opacity-50 blur-2xl"
        aria-hidden="true"
      />
      <Image
        src={listing.image_url}
        alt={listing.title}
        fill
        preload
        sizes="(min-width: 1024px) calc(100vw - 380px), 100vw"
        className="object-contain"
      />
      <Link
        href="/"
        className="absolute top-3 left-3 grid size-10 place-items-center rounded-full bg-black/50 text-white backdrop-blur hover:bg-black/70"
        aria-label="Close and go back to Marketplace"
      >
        <X className="size-6" aria-hidden="true" />
      </Link>
    </div>
  );
}

function ItemSkeleton() {
  return (
    <main className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-none lg:flex-row" aria-busy="true">
      <div className="aspect-square max-h-[75vh] w-full shrink-0 bg-[#1c1e21] lg:aspect-auto lg:h-full lg:max-h-none lg:flex-1" />
      <div className="w-full shrink-0 space-y-3 bg-surface p-4 lg:w-[380px]">
        <div className="h-7 w-3/4 animate-pulse rounded bg-hairline" />
        <div className="h-5 w-20 animate-pulse rounded bg-hairline" />
        <div className="h-3.5 w-48 animate-pulse rounded bg-hairline" />
        <div className="h-9 w-full animate-pulse rounded-lg bg-hairline" />
        <div className="h-24 w-full animate-pulse rounded-lg bg-hairline" />
      </div>
    </main>
  );
}
