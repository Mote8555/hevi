import { getPool } from "@/lib/db";
import { validateEnquiryInput } from "@/lib/enquiry-validation";
import { auth } from "@/lib/auth/server";
import type { PoolClient } from "pg";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const validation = validateEnquiryInput(body);
  if (!validation.data) {
    return Response.json({
      error: "Check the highlighted fields and try again.",
      fieldErrors: validation.fieldErrors,
    }, { status: 400 });
  }
  const enquiry = validation.data;
  let client: PoolClient | undefined;

  try {
    const { data: session, error: sessionError } = await auth.getSession();
    if (sessionError) throw new Error(`Unable to load the current session: ${sessionError.message}`);

    client = await getPool().connect();
    await client.query("BEGIN");
    const listing = await client.query<{ id: string; supplier_business_id: string }>(
      `SELECT id, supplier_business_id
       FROM listings
       WHERE id = $1 AND status = 'published'
       FOR SHARE`,
      [enquiry.listingId],
    );
    if (!listing.rows[0]) {
      await client.query("ROLLBACK");
      return Response.json({ error: "This listing is no longer available." }, { status: 404 });
    }

    const savedEnquiry = await client.query<{ id: string }>(
      `INSERT INTO enquiries (
         listing_id, supplier_business_id, auth_user_id, contact_name, contact_phone, contact_email,
         project_location, message, requested_start_date, requested_duration,
         requested_duration_unit, preferred_contact_method
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [
        listing.rows[0].id,
        listing.rows[0].supplier_business_id,
        session?.user?.id ?? null,
        enquiry.name,
        enquiry.phone,
        enquiry.email,
        enquiry.area,
        enquiry.message,
        enquiry.startDate,
        enquiry.duration,
        enquiry.durationUnit,
        enquiry.contactMethod,
      ],
    );
    const enquiryId = savedEnquiry.rows[0].id;

    await client.query(
      `INSERT INTO enquiry_consent_records (
         enquiry_id, consent_type, consent_text_version,
         privacy_notice_version, consent_granted, source
       ) VALUES
         ($1, 'enquiry_sharing', 'enquiry-sharing-v1', 'privacy-v1', true, 'public_enquiry_form'),
         ($1, 'marketing', 'marketing-v1', 'privacy-v1', $2, 'public_enquiry_form')`,
      [enquiryId, enquiry.marketingConsent],
    );
    await client.query("COMMIT");
    return Response.json({ enquiryId }, { status: 201 });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("POST /api/enquiries rollback failed:", rollbackError);
      }
    }
    console.error("POST /api/enquiries failed:", error);
    return Response.json({ error: "Unable to save your enquiry. Please try again." }, { status: 500 });
  } finally {
    client?.release();
  }
}
