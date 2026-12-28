import "server-only";

import type { QueryResultRow } from "pg";
import { categoryPresentation, type EquipmentCategory, type EquipmentListing } from "@/lib/catalogue";
import { getPool } from "@/lib/db";

type CategoryRow = QueryResultRow & {
  slug: string;
  name: string;
  description: string | null;
};

type ListingRow = QueryResultRow & {
  id: string;
  slug: string;
  category: string;
  categoryName: string;
  title: string;
  description: string | null;
  supplier: string;
  county: string | null;
  town: string | null;
  locationText: string | null;
  rateKes: string | number;
  rateUnit: EquipmentListing["rateUnit"];
  condition: EquipmentListing["condition"];
  deliveryAvailable: boolean;
  operatorAvailable: boolean;
  primaryImageId: string | null;
};

const listingSelect = `
  SELECT
    l.id,
    l.slug,
    c.slug AS category,
    c.name AS "categoryName",
    l.title,
    COALESCE(l.description, e.description, '') AS description,
    sb.business_name AS supplier,
    l.county,
    l.town,
    l.location_text AS "locationText",
    l.hire_rate::float8 AS "rateKes",
    l.rate_unit AS "rateUnit",
    e.condition,
    l.delivery_available AS "deliveryAvailable",
    l.operator_available AS "operatorAvailable",
    primary_image.id AS "primaryImageId"
  FROM listings l
  JOIN equipment e ON e.id = l.equipment_id
  JOIN equipment_categories c ON c.id = e.category_id
  JOIN supplier_businesses sb ON sb.id = l.supplier_business_id
  LEFT JOIN LATERAL (
    SELECT li.id
    FROM listing_images li
    WHERE li.listing_id = l.id AND li.is_primary = true
    ORDER BY li.display_order
    LIMIT 1
  ) primary_image ON true
  WHERE l.status = 'published'
    AND sb.verification_status = 'verified'`;

function mapListing(row: ListingRow): EquipmentListing {
  const presentation = categoryPresentation(row.category);
  return {
    id: row.id,
    slug: row.slug,
    category: row.category,
    categoryName: row.categoryName,
    title: row.title,
    description: row.description ?? "",
    supplier: row.supplier,
    county: row.county ?? "",
    town: row.town ?? row.locationText ?? row.county ?? "Location not provided",
    rateKes: Number(row.rateKes),
    rateUnit: row.rateUnit,
    condition: row.condition,
    deliveryAvailable: row.deliveryAvailable,
    operatorAvailable: row.operatorAvailable,
    image: row.primaryImageId ? `/api/listing-images/${row.primaryImageId}` : presentation.image,
    imageAlt: row.primaryImageId ? row.title : presentation.imageAlt,
    imageSource: row.primaryImageId ? "supplier" : "category",
  };
}

export async function getCategories(): Promise<EquipmentCategory[]> {
  const result = await getPool().query<CategoryRow>(`
    SELECT slug, name, description
    FROM equipment_categories
    WHERE is_active = true
    ORDER BY name`);

  return result.rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    description: row.description ?? "",
    ...categoryPresentation(row.slug),
  }));
}

export async function getCategoryBySlug(slug: string): Promise<EquipmentCategory | null> {
  const result = await getPool().query<CategoryRow>(
    `SELECT slug, name, description
     FROM equipment_categories
     WHERE slug = $1 AND is_active = true`,
    [slug],
  );
  const row = result.rows[0];
  return row
    ? {
        slug: row.slug,
        name: row.name,
        description: row.description ?? "",
        ...categoryPresentation(row.slug),
      }
    : null;
}

export async function getPublishedListings(filters: {
  query?: string;
  category?: string;
  county?: string;
} = {}): Promise<EquipmentListing[]> {
  const conditions: string[] = [];
  const values: string[] = [];

  if (filters.query?.trim()) {
    values.push(filters.query.trim());
    const parameter = `$${values.length}`;
    conditions.push(`strpos(lower(concat_ws(' ', l.title, e.equipment_name, e.brand, e.model, sb.business_name, l.town, l.county, l.location_text, c.name)), lower(${parameter})) > 0`);
  }
  if (filters.category?.trim()) {
    values.push(filters.category.trim());
    conditions.push(`c.slug = $${values.length}`);
  }
  if (filters.county?.trim()) {
    values.push(filters.county.trim());
    const parameter = `$${values.length}`;
    conditions.push(`(strpos(lower(coalesce(l.county, '')), lower(${parameter})) > 0 OR strpos(lower(coalesce(l.town, '')), lower(${parameter})) > 0)`);
  }

  const where = conditions.length ? ` AND ${conditions.join(" AND ")}` : "";
  const result = await getPool().query<ListingRow>(
    `${listingSelect}${where} ORDER BY l.published_at DESC, l.created_at DESC`,
    values,
  );
  return result.rows.map(mapListing);
}

export async function getPublishedListingBySlug(
  slug: string,
  categorySlug?: string,
): Promise<EquipmentListing | null> {
  const values = [slug];
  let categoryCondition = "";
  if (categorySlug) {
    values.push(categorySlug);
    categoryCondition = ` AND c.slug = $${values.length}`;
  }

  const result = await getPool().query<ListingRow>(
    `${listingSelect} AND l.slug = $1${categoryCondition} LIMIT 1`,
    values,
  );
  return result.rows[0] ? mapListing(result.rows[0]) : null;
}
