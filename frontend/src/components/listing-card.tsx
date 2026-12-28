import Image from "next/image";
import Link from "next/link";
import { formatKes, type EquipmentListing } from "@/lib/catalogue";

export function ListingCard({ listing }: { listing: EquipmentListing }) {
  return (
    <article className="listing-card">
      <Link
        className="listing-image-link"
        href={`/equipment/${listing.category}/${listing.slug}`}
        aria-label={`View ${listing.title} listing`}
      >
        <Image
          alt={listing.imageAlt}
          className="listing-image"
          height={520}
          loading="lazy"
          src={listing.image}
          unoptimized
          width={760}
        />
        <span className="sample-image-label">{listing.imageSource === "supplier" ? "Supplier photo" : "Category photo"}</span>
      </Link>
      <div className="listing-card-body">
        <div className="listing-card-topline">
          <span className="eyebrow">{listing.categoryName}</span>
        </div>
        <h2><Link href={`/equipment/${listing.category}/${listing.slug}`}>{listing.title}</Link></h2>
        <p className="listing-location">{listing.county ? `${listing.town}, ${listing.county} County` : listing.town}</p>
        <p className="listing-supplier">{listing.supplier}</p>
        <div className="listing-rate">
          <strong>{formatKes(listing.rateKes)} / {listing.rateUnit}</strong>
          <span>Supplier rate</span>
        </div>
        <Link className="text-link" href={`/equipment/${listing.category}/${listing.slug}`}>
          View listing <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}

export function ListingGrid({ items }: { items: EquipmentListing[] }) {
  if (!items.length) {
    return (
      <div className="empty-state" role="status">
        <h2>No published listings match those filters</h2>
        <p>Try a different search or check back later. This catalogue shows published supplier listings only.</p>
        <Link className="button button-secondary" href="/equipment">Clear filters</Link>
      </div>
    );
  }

  return <div className="listing-grid">{items.map((item) => <ListingCard key={item.slug} listing={item} />)}</div>;
}
