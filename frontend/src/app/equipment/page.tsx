import type { Metadata } from "next";
import Link from "next/link";
import { ListingGrid } from "@/components/listing-card";
import { InfoBanner, PageShell } from "@/components/site-shell";
import { SearchForm } from "@/components/search-form";
import { getCategories, getPublishedListings } from "@/lib/catalogue-data";

export const metadata: Metadata = {
  title: "Browse construction equipment",
  description: "Search published construction equipment listings by name, category, town, or county.",
};

type SearchValues = { q?: string | string[]; category?: string | string[]; county?: string | string[] };

export const dynamic = "force-dynamic";

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default async function EquipmentPage({ searchParams }: { searchParams: Promise<SearchValues> }) {
  const params = await searchParams;
  const query = firstValue(params.q);
  const category = firstValue(params.category);
  const county = firstValue(params.county);
  const [results, categories] = await Promise.all([
    getPublishedListings({ query, category, county }),
    getCategories(),
  ]);

  return (
    <PageShell>
      <main className="page-main shell">
        <section className="page-heading">
          <span className="eyebrow">Equipment catalogue</span>
          <h1>Find equipment by category.</h1>
          <p className="lead">Search published equipment and explore supplier listings. Confirm availability, prices, and service areas directly.</p>
          <SearchForm categories={categories} query={query} category={category} county={county} />
          <div className="sample-page-notice"><InfoBanner>Listings are published by suppliers. Confirm details directly before making arrangements.</InfoBanner></div>
        </section>
        <section aria-labelledby="catalogue-results-title" className="section-compact">
          <div className="results-bar">
            <h2 id="catalogue-results-title" className="visually-hidden">Catalogue results</h2>
            <p aria-live="polite" role="status">{results.length} {results.length === 1 ? "listing" : "listings"}</p>
            {category && <span>{categories.find((item) => item.slug === category)?.name ?? "Selected category"}</span>}
          </div>
          <ListingGrid items={results} />
        </section>
        <section aria-labelledby="all-categories" className="section-compact">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Browse categories</span>
              <h2 id="all-categories">All equipment categories</h2>
            </div>
          </div>
          <div className="category-chip-list">
            {categories.map((item) => <Link className="category-chip" href={`/equipment/${item.slug}`} key={item.slug}>{item.name}</Link>)}
          </div>
        </section>
      </main>
    </PageShell>
  );
}
