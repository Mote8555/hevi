import { notFound, redirect } from "next/navigation";
import { getCategoryBySlug } from "@/lib/catalogue-data";

type LegacyListingsProps = {
  searchParams: Promise<{ category?: string | string[]; equipment?: string | string[] }>;
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default async function LegacyListingsPage({ searchParams }: LegacyListingsProps) {
  const params = await searchParams;
  const category = first(params.category);
  const equipment = first(params.equipment).replaceAll("-", " ").trim();
  if (!await getCategoryBySlug(category) || !equipment) notFound();

  redirect(`/equipment/${category}?q=${encodeURIComponent(equipment)}`);
}
