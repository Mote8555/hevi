import "server-only";

import { auth } from "@/lib/auth/server";
import { getPool } from "@/lib/db";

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

export type AdminSupplierSummary = {
  id: string;
  businessName: string;
  businessEmail: string | null;
  businessPhone: string | null;
  county: string | null;
  town: string | null;
  listingCount: number;
};

export async function getAdminSuppliers(): Promise<AdminSupplierSummary[]> {
  const result = await getPool().query<{
    id: string;
    businessName: string;
    businessEmail: string | null;
    businessPhone: string | null;
    county: string | null;
    town: string | null;
    listingCount: string;
  }>(`
    SELECT
      sb.id,
      sb.business_name AS "businessName",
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

  return result.rows.map((row) => ({ ...row, listingCount: Number(row.listingCount) }));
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
