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
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="px-0.5 pt-2">
        <p className="text-[17px] leading-tight font-semibold">{formatPrice(listing.price)}</p>
        <p className="mt-0.5 line-clamp-2 leading-snug text-ink group-hover:underline">{listing.title}</p>
        <p className="mt-0.5 truncate text-[13px] text-muted">{listing.location}</p>
      </div>
    </Link>
  );
}
