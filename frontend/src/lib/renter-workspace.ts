import "server-only";

import { getPool } from "@/lib/db";

export type RenterEnquiry = {
  id: string;
  listingTitle: string;
  supplierName: string;
  message: string;
  projectLocation: string | null;
  requestedStartDate: string | null;
  requestedDuration: string | null;
  requestedDurationUnit: string | null;
  status: "new" | "viewed" | "responded" | "quoted" | "closed" | "spam";
  createdAt: string;
};

export async function getRenterEnquiries(
  authUserId: string,
  email: string,
  emailVerified: boolean,
): Promise<RenterEnquiry[]> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    if (emailVerified) {
      await client.query(`
        UPDATE enquiries
        SET auth_user_id = $1
        WHERE auth_user_id IS NULL
          AND contact_email IS NOT NULL
          AND lower(contact_email) = lower($2)
      `, [authUserId, email]);
    }

    const result = await client.query<RenterEnquiry>(`
      SELECT
        en.id,
        l.title AS "listingTitle",
        sb.business_name AS "supplierName",
        en.message,
        en.project_location AS "projectLocation",
        en.requested_start_date::text AS "requestedStartDate",
        en.requested_duration::text AS "requestedDuration",
        en.requested_duration_unit AS "requestedDurationUnit",
        en.status,
        en.created_at::text AS "createdAt"
      FROM enquiries en
      JOIN listings l ON l.id = en.listing_id
      JOIN supplier_businesses sb ON sb.id = en.supplier_business_id
      WHERE en.auth_user_id = $1
      ORDER BY en.created_at DESC
    `, [authUserId]);

    await client.query("COMMIT");
    return result.rows;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
