import { getPool } from "@/lib/db";
import { getListingImage } from "@/lib/listing-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ imageId: string }> },
) {
  const { imageId } = await params;
  if (!uuidPattern.test(imageId)) return new Response("Not found.", { status: 404 });

  try {
    const result = await getPool().query<{
      storageKey: string;
      mimeType: "image/jpeg" | "image/png" | "image/webp";
      fileSizeBytes: string;
    }>(`
      SELECT li.storage_key AS "storageKey",
             li.mime_type AS "mimeType",
             li.file_size_bytes::text AS "fileSizeBytes"
      FROM listing_images li
      JOIN listings l ON l.id = li.listing_id
      WHERE li.id = $1
        AND li.is_primary = true
        AND l.status = 'published'
    `, [imageId]);

    const image = result.rows[0];
    if (!image) return new Response("Not found.", { status: 404 });

    const stored = await getListingImage(image.storageKey);
    if (!stored.Body) throw new Error("The stored listing image had no response body.");

    return new Response(stored.Body.transformToWebStream(), {
      headers: {
        "Cache-Control": "no-store",
        "Content-Length": image.fileSizeBytes,
        "Content-Type": image.mimeType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/listing-images/[imageId] failed:", error);
    return new Response("Image unavailable.", { status: 502 });
  }
}
