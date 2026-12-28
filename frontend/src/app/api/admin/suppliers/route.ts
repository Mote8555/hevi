import { adminAccessResponse, getAdminAccess, getAdminSuppliers, hasSameOrigin } from "@/lib/admin-access";
import { getPool } from "@/lib/db";
import { validateSupplierInput } from "@/lib/admin-validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    const access = await getAdminAccess();
    if (access.kind !== "admin") return adminAccessResponse(access);
    return Response.json({ suppliers: await getAdminSuppliers() });
  } catch (error) {
    console.error("GET /api/admin/suppliers failed:", error);
    return Response.json({ error: "Unable to load suppliers." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) {
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  try {
    const access = await getAdminAccess();
    if (access.kind !== "admin") return adminAccessResponse(access);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Submit supplier details as JSON." }, { status: 400 });
    }

    const parsed = validateSupplierInput(body);
    if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const inserted = await client.query<{ id: string }>(`
        INSERT INTO supplier_businesses (
          business_name,
          business_description,
          business_phone,
          business_email,
          physical_address,
          county,
          town,
          verification_status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'verified')
        RETURNING id
      `, [
        parsed.value.businessName,
        parsed.value.businessDescription,
        parsed.value.businessPhone,
        parsed.value.businessEmail,
        parsed.value.physicalAddress,
        parsed.value.county,
        parsed.value.town,
      ]);
      const supplier = inserted.rows[0];
      if (!supplier) throw new Error("Supplier insert did not return an id.");

      await client.query(`
        INSERT INTO app_admin_audit_logs (actor_auth_user_id, action, entity_type, entity_id, details)
        VALUES ($1, 'supplier.created', 'supplier_business', $2, $3::jsonb)
      `, [access.user.id, supplier.id, JSON.stringify({ verificationConfirmed: true })]);
      await client.query("COMMIT");
      return Response.json({ supplier: { id: supplier.id, businessName: parsed.value.businessName } }, { status: 201 });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("POST /api/admin/suppliers failed:", error);
    return Response.json({ error: "Unable to create supplier." }, { status: 500 });
  }
}
