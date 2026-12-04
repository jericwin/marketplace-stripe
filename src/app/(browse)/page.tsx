import { Suspense } from "react";
import { ListingGrid, ListingGridSkeleton } from "@/components/listing-grid";

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) ?? "";
}

async function Results({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { q } = await searchParams;
  return <ListingGrid search={firstParam(q)} />;
}

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<ListingGridSkeleton />}>
      <Results searchParams={searchParams} />
    </Suspense>
  );
}
