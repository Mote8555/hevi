import Image from "next/image";
import Link from "next/link";
import { ListingGrid } from "@/components/listing-card";
import { InfoBanner, PageShell } from "@/components/site-shell";
import { SearchForm } from "@/components/search-form";
import { categoryPresentation } from "@/lib/catalogue";
import { getCategories, getPublishedListings } from "@/lib/catalogue-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, listings] = await Promise.all([getCategories(), getPublishedListings()]);
  const heroImage = categoryPresentation("heavy-construction-machinery");

  return (
    <PageShell>
      <main className="page-main">
        <div className="shell">
          <div className="hero">
            <div className="hero-copy">
              <span className="eyebrow">Construction equipment hire · Kenya</span>
              <h1>Find the right equipment for your next project.</h1>
              <p className="lead">Explore equipment categories and send a request to learn more from a supplier. No instant booking or payment is offered here.</p>
              <div className="hero-actions">
                <Link className="button" href="/equipment">Browse equipment</Link>
                <Link className="button button-secondary" href="/how-it-works">How it works</Link>
              </div>
              <div className="sample-page-notice"><InfoBanner>Listings are published by suppliers. Confirm details directly before making arrangements.</InfoBanner></div>
            </div>
            <div className="hero-visual">
              <Image
                alt="Construction machinery at a work site"
                fill
                priority
                sizes="(max-width: 760px) 100vw, 48vw"
                src={heroImage.image}
                unoptimized
              />
              <div className="hero-caption">
                <strong>Equipment discovery, made simpler</strong>
                <span>Availability and terms are confirmed with each supplier.</span>
              </div>
            </div>
          </div>
          <section aria-labelledby="home-search-title" className="section-compact">
            <div className="section-heading">
              <div>
                <span className="eyebrow">Start your search</span>
                <h2 id="home-search-title">What are you looking for?</h2>
              </div>
            </div>
            <SearchForm categories={categories} />
          </section>
          <section aria-labelledby="category-title" className="section">
            <div className="section-heading">
              <div>
                <span className="eyebrow">Explore categories</span>
                <h2 id="category-title">Equipment for every stage of the job</h2>
              </div>
              <Link className="text-link" href="/equipment">View all equipment →</Link>
            </div>
            <div className="category-grid">
              {categories.map((category) => (
                <Link className="category-card" href={`/equipment/${category.slug}`} key={category.slug}>
                  <div className="category-image">
                    <Image
                      alt={category.imageAlt}
                      fill
                      loading="lazy"
                      sizes="(max-width: 540px) 100vw, (max-width: 760px) 50vw, 33vw"
                      src={category.image}
                      unoptimized
                    />
                  </div>
                  <div className="category-card-body">
                    <span className="eyebrow">Equipment category</span>
                    <h2>{category.name}</h2>
                    <p>{category.description}</p>
                    <span className="text-link">Explore category →</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
          <section aria-labelledby="featured-title" className="section">
            <div className="section-heading">
              <div>
                <span className="eyebrow">Recently published</span>
                <h2 id="featured-title">Equipment available to enquire about</h2>
                <p>Confirm availability, delivery, and final terms directly with each supplier.</p>
              </div>
              <Link className="text-link" href="/equipment">Browse catalogue →</Link>
            </div>
            <ListingGrid items={listings.slice(0, 3)} />
          </section>
          <section className="section">
            <div className="content-panel how-card">
              <div>
                <span className="eyebrow">How the marketplace works</span>
                <h2>Enquire first. Confirm directly.</h2>
                <p>Send your requirements to a supplier, review their response, and confirm the details with them. Sending an enquiry does not reserve equipment.</p>
              </div>
              <Link className="button" href="/equipment">Find equipment</Link>
            </div>
          </section>
        </div>
      </main>
    </PageShell>
  );
}
