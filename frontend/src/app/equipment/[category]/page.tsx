import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListingGrid } from "@/components/listing-card";
import { Breadcrumbs, InfoBanner, PageShell } from "@/components/site-shell";
import { getCategoryBySlug, getPublishedListings } from "@/lib/catalogue-data";

type CategoryPageProps = { params: Promise<{ category: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { category: slug } = await params;
  const category = await getCategoryBySlug(slug);
  return category
    ? { title: category.name, description: category.description }
    : { title: "Equipment category" };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { category: slug } = await params;
  const [category, results] = await Promise.all([
    getCategoryBySlug(slug),
    getPublishedListings({ category: slug }),
  ]);
  if (!category) notFound();

  return (
    <PageShell>
      <main className="page-main shell">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Equipment", href: "/equipment" }, { label: category.name }]} />
        <section className="page-heading">
          <span className="eyebrow">Equipment category</span>
          <h1>{category.name}</h1>
          <p className="lead">{category.description} Browse published listings and enquire to confirm details directly.</p>
          <InfoBanner>Confirm specifications, availability, and hire terms directly with each supplier.</InfoBanner>
        </section>
        <section aria-labelledby="category-listings" className="section-compact">
          <div className="results-bar">
            <h2 id="category-listings" className="visually-hidden">{category.name} listings</h2>
            <p>{results.length} {results.length === 1 ? "listing" : "listings"}</p>
            <Link className="text-link" href="/equipment">All categories →</Link>
          </div>
          <ListingGrid items={results} />
        </section>
      </main>
    </PageShell>
  );
}
