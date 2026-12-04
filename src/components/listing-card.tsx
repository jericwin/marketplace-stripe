import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/lib/format";
import type { Listing } from "@/lib/listings";

export function ListingCard({ listing, priority }: { listing: Listing; priority?: boolean }) {
  return (
    <Link href={`/item/${listing.id}`} className="group block rounded-lg focus-visible:outline-offset-4">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-hairline">
        <Image
          src={listing.image_url}
          alt={listing.title}
          fill
          preload={priority}
          sizes="(min-width: 1280px) 220px, (min-width: 1024px) 22vw, (min-width: 640px) 30vw, 50vw"
          className={`object-cover transition-transform duration-300 group-hover:scale-[1.03] ${listing.sold_at ? "opacity-60" : ""}`}
        />
        {listing.sold_at && (
          <span className="absolute top-2 left-2 rounded-md bg-ink/85 px-2 py-0.5 text-[13px] font-bold tracking-wide text-white uppercase">
            Sold
          </span>
        )}
      </div>
      <div className="px-0.5 pt-2">
        <p className="text-[17px] leading-tight font-semibold">
          {listing.sold_at ? <span className="text-muted">Sold · {formatPrice(listing.price)}</span> : formatPrice(listing.price)}
        </p>
        <p className="mt-0.5 line-clamp-2 leading-snug text-ink group-hover:underline">{listing.title}</p>
        <p className="mt-0.5 truncate text-[13px] text-muted">{listing.location}</p>
      </div>
    </Link>
  );
}
