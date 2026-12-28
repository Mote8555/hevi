import { notFound, redirect } from "next/navigation";
import { getCategoryBySlug, getPublishedListings } from "@/lib/catalogue-data";

type LegacyDetailsProps = {
  searchParams: Promise<{
    category?: string | string[];
    equipment?: string | string[];
    listing?: string | string[];
  }>;
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default async function LegacyDetailsPage({ searchParams }: LegacyDetailsProps) {
  const params = await searchParams;
  const category = first(params.category);
  const equipment = first(params.equipment);
  const listingIndex = first(params.listing) === "sample-2" ? 1 : 0;
  if (!await getCategoryBySlug(category)) notFound();

  const matches = await getPublishedListings({ category, query: equipment.replaceAll("-", " ") });
  if (matches.length === 0) redirect(`/equipment/${category}`);
  const listing = matches[listingIndex] ?? matches[0];
  redirect(`/equipment/${category}/${listing.slug}`);
}
