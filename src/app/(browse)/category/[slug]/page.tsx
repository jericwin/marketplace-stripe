import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListingGrid, ListingGridSkeleton } from "@/components/listing-grid";
import { CATEGORIES, findCategory } from "@/lib/categories";

export function generateStaticParams() {
  return CATEGORIES.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = findCategory(slug);
  return category ? { title: category.label } : {};
}

async function Results({
  slug,
  searchParams,
}: {
  slug: string;
  searchParams: PageProps<"/category/[slug]">["searchParams"];
}) {
  const { q } = await searchParams;
  const search = (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 100) ?? "";
  return <ListingGrid search={search} category={slug} />;
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  const { slug } = await params;
  const category = findCategory(slug);
  if (!category) notFound();

  return (
    <Suspense fallback={<ListingGridSkeleton label={category.label} />}>
      <Results slug={slug} searchParams={searchParams} />
    </Suspense>
  );
}
