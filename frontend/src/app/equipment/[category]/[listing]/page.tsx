import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnquiryForm } from "@/components/enquiry-form";
import { Breadcrumbs, InfoBanner, PageShell, StatusBadge } from "@/components/site-shell";
import { formatKes } from "@/lib/catalogue";
import { getCategoryBySlug, getPublishedListingBySlug } from "@/lib/catalogue-data";

type ListingPageProps = { params: Promise<{ category: string; listing: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: ListingPageProps): Promise<Metadata> {
  const { category, listing: listingSlug } = await params;
  const listing = await getPublishedListingBySlug(listingSlug, category);
  return listing
    ? { title: listing.title, description: listing.description }
    : { title: "Equipment listing" };
}

export default async function ListingPage({ params }: ListingPageProps) {
  const { category: categorySlug, listing: listingSlug } = await params;
  const [listing, category] = await Promise.all([
    getPublishedListingBySlug(listingSlug, categorySlug),
    getCategoryBySlug(categorySlug),
  ]);
  if (!listing || !category) notFound();

  const facts = [
    ["Condition", listing.condition ?? "Not provided"],
    ["Delivery", listing.deliveryAvailable ? "Available" : "Not offered"],
    ["Operator", listing.operatorAvailable ? "Available" : "Not offered"],
    ["Availability", "Confirm with supplier"],
  ];

  return (
    <PageShell>
      <main className="page-main">
        <Breadcrumbs items={[
          { label: "Home", href: "/" },
          { label: "Equipment", href: "/equipment" },
          { label: category.name, href: `/equipment/${category.slug}` },
          { label: listing.title },
        ]} />
        <div className="shell detail-grid">
          <div className="detail-description">
            <div className="detail-photo">
              <Image alt={listing.imageAlt} fill priority sizes="(max-width: 760px) 100vw, 60vw" src={listing.image} unoptimized />
            </div>
            <div className="sample-page-notice">
              <InfoBanner>
                {listing.imageSource === "supplier"
                  ? "Supplier-provided photo. Confirm specifications, availability, and final terms directly with the supplier."
                  : "Representative category imagery. Confirm specifications, availability, and final terms directly with the supplier."}
              </InfoBanner>
            </div>
            <section className="content-panel">
              <h2>Equipment details</h2>
              <p>{listing.description}</p>
              <div className="detail-facts">
                {facts.map(([label, value]) => (
                  <div className="detail-fact" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <p className="muted">Confirm specifications, quantity, working condition, hire dates, delivery, and final terms with the supplier.</p>
            </section>
            <section className="content-panel">
              <h2>Supplier</h2>
              <p><strong>{listing.supplier}</strong></p>
              <p className="muted">Contact the supplier to confirm business details and service availability.</p>
            </section>
          </div>
          <aside className="detail-panel" aria-labelledby="listing-title">
            <span className="eyebrow">{category.name}</span>
            <h1 id="listing-title">{listing.title}</h1>
            <p className="detail-location">{listing.county ? `${listing.town}, ${listing.county} County` : listing.town}</p>
            <StatusBadge tone="success">Published listing</StatusBadge>
            <div className="detail-rate">
              <strong>{formatKes(listing.rateKes)}</strong>
              <span>per {listing.rateUnit}</span>
            </div>
            <p className="muted" style={{ marginBlock: "14px" }}>No availability calendar is connected. Contact the supplier to confirm dates.</p>
            <Link className="button" href="#enquiry">Send an enquiry</Link>
            <div className="demo-only-notice" style={{ marginTop: "15px" }}>
              An enquiry is not a booking and does not reserve equipment or process payments.
            </div>
          </aside>
        </div>
        <section className="detail-enquiry" id="enquiry">
          <div className="shell">
            <div className="detail-enquiry-header">
              <span className="eyebrow">Guest enquiry</span>
              <h2>Ask about this equipment</h2>
              <p className="lead">Share your requirements and contact preference. Your enquiry will be saved and shared with the selected supplier.</p>
            </div>
            <EnquiryForm listingId={listing.id} listingTitle={listing.title} supplier={listing.supplier} />
          </div>
        </section>
      </main>
    </PageShell>
  );
}
