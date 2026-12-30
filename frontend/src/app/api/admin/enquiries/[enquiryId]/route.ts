import { adminAccessResponse, getAdminAccess, hasSameOrigin } from "@/lib/admin-access";
import { validateAdminEnquiryStatus } from "@/lib/admin-validation";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ enquiryId: string }> },
) {
  if (!hasSameOrigin(request)) {
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  try {
    const access = await getAdminAccess();
    if (access.kind !== "admin") return adminAccessResponse(access);

    const { enquiryId } = await params;
    if (!uuidPattern.test(enquiryId)) return Response.json({ error: "Enquiry not found." }, { status: 404 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Submit the enquiry status as JSON." }, { status: 400 });
    }

    const parsed = validateAdminEnquiryStatus(body);
    if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });

    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const current = await client.query<{ status: string }>(
        "SELECT status FROM enquiries WHERE id = $1 FOR UPDATE",
        [enquiryId],
      );
      const previousStatus = current.rows[0]?.status;
      if (!previousStatus) {
        await client.query("ROLLBACK");
        return Response.json({ error: "Enquiry not found." }, { status: 404 });
      }

      if (previousStatus !== parsed.value) {
        await client.query(
          "UPDATE enquiries SET status = $1, updated_at = now() WHERE id = $2",
          [parsed.value, enquiryId],
        );
        await client.query(`
          INSERT INTO app_admin_audit_logs (actor_auth_user_id, action, entity_type, entity_id, details)
          VALUES ($1, 'enquiry.status_updated', 'enquiry', $2, $3::jsonb)
        `, [
          access.user.id,
          enquiryId,
          JSON.stringify({ previousStatus, newStatus: parsed.value }),
        ]);
      }

      await client.query("COMMIT");
      return Response.json({ enquiry: { id: enquiryId, status: parsed.value } });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("PATCH /api/admin/enquiries/[enquiryId] failed:", error);
    return Response.json({ error: "Unable to update enquiry status." }, { status: 500 });
  }
}
