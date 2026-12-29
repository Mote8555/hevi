import Image from "next/image";
import Link from "next/link";
import { HeroSlideshow } from "@/components/hero-slideshow";
import { ListingGrid } from "@/components/listing-card";
import { PageShell } from "@/components/site-shell";
import { SearchForm } from "@/components/search-form";
import { getCategories, getPublishedListings } from "@/lib/catalogue-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, listings] = await Promise.all([getCategories(), getPublishedListings()]);

  return (
    <PageShell>
      <main className="page-main">
        <div className="shell">
          <div className="hero">
            <div className="hero-copy">
              <span className="eyebrow">Construction equipment hire · Kenya</span>
              <h1>We have the right equipment for your next project.</h1>
              <p className="lead">Explore our extensive catalogue of construction equipment available for hire across Kenya.</p>
              <div className="hero-actions">
                <Link className="button" href="/equipment">Browse equipment</Link>
                <Link className="button button-secondary" href="/how-it-works">How it works</Link>
              </div>
            </div>
            <div className="hero-visual">
              <HeroSlideshow />
              <div className="hero-caption">
                <strong>HeviHevi</strong>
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
                <h2 id="category-title">Heavy Or Light? </h2>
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
              </div>
              <Link className="text-link" href="/equipment">See More →</Link>
            </div>
            <ListingGrid items={listings.slice(0, 3)} />
          </section>
         
        </div>
      </main>
    </PageShell>
  );
}
