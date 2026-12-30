import "server-only";

import { auth } from "@/lib/auth/server";
import { getPool } from "@/lib/db";
import type { AdminEnquirySummary, AdminEquipmentSummary, AdminSupplierSummary } from "@/lib/admin-types";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
};

export type AdminAccess =
  | { kind: "admin"; user: AdminUser }
  | { kind: "signed-out" }
  | { kind: "unverified" }
  | { kind: "forbidden" };

export async function getAdminAccess(): Promise<AdminAccess> {
  const { data, error } = await auth.getSession();
  if (error) throw new Error(`Unable to verify the current session: ${error.message}`);
  const user = data?.user;
  if (!user) return { kind: "signed-out" };
  if (!user.emailVerified) return { kind: "unverified" };

  const result = await getPool().query<{ present: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM app_admins WHERE auth_user_id = $1) AS present",
    [user.id],
  );
  if (!result.rows[0]?.present) return { kind: "forbidden" };

  return {
    kind: "admin",
    user: { id: user.id, name: user.name, email: user.email },
  };
}

export async function hasAppAdminRole(authUserId: string): Promise<boolean> {
  const result = await getPool().query<{ present: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM app_admins WHERE auth_user_id = $1) AS present",
    [authUserId],
  );
  return result.rows[0]?.present === true;
}

export function adminAccessResponse(access: Exclude<AdminAccess, { kind: "admin" }>): Response {
  if (access.kind === "signed-out") {
    return Response.json({ error: "Sign in to continue." }, { status: 401 });
  }
  if (access.kind === "unverified") {
    return Response.json({ error: "Verify your email before using admin tools." }, { status: 403 });
  }
  return Response.json({ error: "Admin access is required." }, { status: 403 });
}

export function hasSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function getAdminSuppliers(): Promise<AdminSupplierSummary[]> {
  const pool = getPool();
  const suppliersResult = await pool.query<{
    id: string;
    businessName: string;
    verificationStatus: AdminSupplierSummary["verificationStatus"];
    businessEmail: string | null;
    businessPhone: string | null;
    county: string | null;
    town: string | null;
    listingCount: string;
  }>(`
    SELECT
      sb.id,
      sb.business_name AS "businessName",
      sb.verification_status AS "verificationStatus",
      sb.business_email AS "businessEmail",
      sb.business_phone AS "businessPhone",
      sb.county,
      sb.town,
      count(l.id)::text AS "listingCount"
    FROM supplier_businesses sb
    LEFT JOIN listings l ON l.supplier_business_id = sb.id
    GROUP BY sb.id
    ORDER BY sb.created_at DESC, sb.business_name
  `);

  if (!suppliersResult.rows.length) return [];

  const supplierIds = suppliersResult.rows.map((supplier) => supplier.id);
  const [equipmentResult, enquiriesResult] = await Promise.all([
    pool.query<{
      supplierId: string;
      id: string;
      equipmentName: string;
      categoryName: string;
      inventoryType: "individual" | "quantity";
      brand: string | null;
      model: string | null;
      yearOfManufacture: number | null;
      condition: string | null;
      quantityTotal: number | null;
      quantityAvailable: number | null;
      listingId: string | null;
      listingTitle: string | null;
      listingStatus: string | null;
      hireRate: string | null;
      rateUnit: string | null;
      listingCounty: string | null;
      listingTown: string | null;
    }>(`
      SELECT
        e.supplier_business_id AS "supplierId",
        e.id,
        e.equipment_name AS "equipmentName",
        ec.name AS "categoryName",
        e.inventory_type AS "inventoryType",
        e.brand,
        e.model,
        e.year_of_manufacture AS "yearOfManufacture",
        e.condition,
        e.quantity_total AS "quantityTotal",
        e.quantity_available AS "quantityAvailable",
        l.id AS "listingId",
        l.title AS "listingTitle",
        l.status AS "listingStatus",
        l.hire_rate::text AS "hireRate",
        l.rate_unit AS "rateUnit",
        l.county AS "listingCounty",
        l.town AS "listingTown"
      FROM equipment e
      JOIN equipment_categories ec ON ec.id = e.category_id
      LEFT JOIN listings l ON l.equipment_id = e.id
      WHERE e.supplier_business_id = ANY($1::uuid[])
      ORDER BY e.created_at DESC, e.equipment_name, l.created_at DESC
    `, [supplierIds]),
    pool.query<AdminEnquirySummary & { supplierId: string }>(`
      SELECT
        en.supplier_business_id AS "supplierId",
        en.id,
        l.title AS "listingTitle",
        e.equipment_name AS "equipmentName",
        en.contact_name AS "contactName",
        en.contact_phone AS "contactPhone",
        en.contact_email AS "contactEmail",
        en.project_location AS "projectLocation",
        en.message,
        en.requested_start_date::text AS "requestedStartDate",
        en.requested_duration::text AS "requestedDuration",
        en.requested_duration_unit AS "requestedDurationUnit",
        en.preferred_contact_method AS "preferredContactMethod",
        en.status,
        en.created_at::text AS "createdAt"
      FROM enquiries en
      JOIN listings l ON l.id = en.listing_id
      JOIN equipment e ON e.id = l.equipment_id
      WHERE en.supplier_business_id = ANY($1::uuid[])
      ORDER BY en.created_at DESC
    `, [supplierIds]),
  ]);

  const equipmentBySupplier = new Map<string, Map<string, AdminEquipmentSummary>>();
  for (const row of equipmentResult.rows) {
    let supplierEquipment = equipmentBySupplier.get(row.supplierId);
    if (!supplierEquipment) {
      supplierEquipment = new Map();
      equipmentBySupplier.set(row.supplierId, supplierEquipment);
    }

    let equipment = supplierEquipment.get(row.id);
    if (!equipment) {
      equipment = {
        id: row.id,
        equipmentName: row.equipmentName,
        categoryName: row.categoryName,
        inventoryType: row.inventoryType,
        brand: row.brand,
        model: row.model,
        yearOfManufacture: row.yearOfManufacture,
        condition: row.condition,
        quantityTotal: row.quantityTotal,
        quantityAvailable: row.quantityAvailable,
        listings: [],
      };
      supplierEquipment.set(row.id, equipment);
    }

    if (row.listingId && row.listingTitle && row.listingStatus && row.hireRate && row.rateUnit) {
      equipment.listings.push({
        id: row.listingId,
        title: row.listingTitle,
        status: row.listingStatus,
        hireRate: row.hireRate,
        rateUnit: row.rateUnit,
        county: row.listingCounty,
        town: row.listingTown,
      });
    }
  }

  const enquiriesBySupplier = new Map<string, AdminEnquirySummary[]>();
  for (const { supplierId, ...enquiry } of enquiriesResult.rows) {
    const supplierEnquiries = enquiriesBySupplier.get(supplierId) ?? [];
    supplierEnquiries.push(enquiry);
    enquiriesBySupplier.set(supplierId, supplierEnquiries);
  }

  return suppliersResult.rows.map((supplier) => ({
    ...supplier,
    listingCount: Number(supplier.listingCount),
    equipment: [...(equipmentBySupplier.get(supplier.id)?.values() ?? [])],
    enquiries: enquiriesBySupplier.get(supplier.id) ?? [],
  }));
}

export async function getAdminCategories(): Promise<{ id: string; slug: string; name: string }[]> {
  const result = await getPool().query<{ id: string; slug: string; name: string }>(`
    SELECT id, slug, name
    FROM equipment_categories
    WHERE is_active = true
    ORDER BY name
  `);
  return result.rows;
}
