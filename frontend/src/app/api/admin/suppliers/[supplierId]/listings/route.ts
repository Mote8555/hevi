import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { adminAccessResponse, getAdminAccess, hasSameOrigin } from "@/lib/admin-access";
import { imageExtensionFor, validateListingInput } from "@/lib/admin-validation";
import { getPool } from "@/lib/db";
import {
  deleteListingImages,
  isListingImageStorageConfigured,
  listingImageStorageKey,
  storeListingImage,
} from "@/lib/listing-storage";

export const runtime = "nodejs";

const maximumImages = 1;
const maximumTotalImageBytes = 4 * 1024 * 1024;
const imageTypes = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} as const;

type PreparedImage = {
  id: string;
  key: string;
  type: keyof typeof imageTypes;
  contentType: string;
  bytes: Buffer;
};

function makeListingSlug(title: string, id: string): string {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "listing";
  return `${base}-${id.replace(/-/g, "")}`;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function prepareImages(formData: FormData, listingId: string): Promise<
  { images: PreparedImage[] } | { error: string }
> {
  const entries = formData.getAll("images");
  if (entries.some((entry) => !(entry instanceof File))) {
    return { error: "Upload image files using JPEG, PNG, or WebP." };
  }

  const files = entries.filter((entry): entry is File => entry instanceof File && entry.size > 0);
  if (files.length > maximumImages) return { error: "Upload one primary photo per listing." };
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > maximumTotalImageBytes) return { error: "Keep the combined image size under 4 MiB." };

  const images: PreparedImage[] = [];
  for (const file of files) {
    const bytes = Buffer.from(await file.arrayBuffer());
    const extension = imageExtensionFor(bytes);
    if (!extension || file.type !== imageTypes[extension]) {
      return { error: "Each upload must be a valid JPEG, PNG, or WebP image." };
    }

    const id = randomUUID();
    images.push({
      id,
      key: listingImageStorageKey(listingId, id, extension),
      type: extension,
      contentType: imageTypes[extension],
      bytes,
    });
  }

  return { images };
}

async function rollbackAndRelease(client: PoolClient, transactionOpen: boolean): Promise<void> {
  try {
    if (transactionOpen) await client.query("ROLLBACK");
  } finally {
    client.release();
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ supplierId: string }> },
) {
  if (!hasSameOrigin(request)) {
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  try {
    const access = await getAdminAccess();
    if (access.kind !== "admin") return adminAccessResponse(access);

    const { supplierId } = await params;
    if (!isUuid(supplierId)) return Response.json({ error: "Supplier not found." }, { status: 404 });

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json({ error: "Submit the listing as multipart form data." }, { status: 400 });
    }

    const formValues = Object.fromEntries(formData.entries());
    const parsed = validateListingInput({
      ...formValues,
      deliveryAvailable: formData.get("deliveryAvailable") === "on",
      operatorAvailable: formData.get("operatorAvailable") === "on",
    });
    if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });

    const pool = getPool();
    const supplierResult = await pool.query<{ verificationStatus: string }>(
      "SELECT verification_status AS \"verificationStatus\" FROM supplier_businesses WHERE id = $1",
      [supplierId],
    );
    const supplier = supplierResult.rows[0];
    if (!supplier) return Response.json({ error: "Supplier not found." }, { status: 404 });
    if (supplier.verificationStatus !== "verified") {
      return Response.json({ error: "Only a verified supplier can have published listings." }, { status: 409 });
    }

    const categoryResult = await pool.query(
      "SELECT 1 FROM equipment_categories WHERE id = $1 AND is_active = true",
      [parsed.value.categoryId],
    );
    if (!categoryResult.rowCount) return Response.json({ error: "Choose an active equipment category." }, { status: 400 });

    const listingId = randomUUID();
    const equipmentId = randomUUID();
    const slug = makeListingSlug(parsed.value.title, listingId);
    const imageResult = await prepareImages(formData, listingId);
    if ("error" in imageResult) return Response.json({ error: imageResult.error }, { status: 400 });
    if (imageResult.images.length && !isListingImageStorageConfigured()) {
      return Response.json({
        error: "Listing photo storage is not configured. Set AWS_REGION, AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY, or remove the photo and retry.",
      }, { status: 503 });
    }

    const uploadedKeys: string[] = [];
    let client: PoolClient | undefined;
    let transactionOpen = false;

    try {
      for (const image of imageResult.images) {
        await storeListingImage(image.key, image.bytes, image.contentType);
        uploadedKeys.push(image.key);
      }

      client = await pool.connect();
      await client.query("BEGIN");
      transactionOpen = true;

      const currentSupplier = await client.query(
        "SELECT 1 FROM supplier_businesses WHERE id = $1 AND verification_status = 'verified' FOR SHARE",
        [supplierId],
      );
      if (!currentSupplier.rowCount) throw new Error("Supplier verification changed while creating the listing.");

      await client.query(`
        INSERT INTO equipment (
          id, supplier_business_id, category_id, inventory_type, equipment_name, brand, model,
          year_of_manufacture, description, condition, quantity_total, quantity_available
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::integer, $11::integer)
      `, [
        equipmentId,
        supplierId,
        parsed.value.categoryId,
        parsed.value.inventoryType,
        parsed.value.equipmentName,
        parsed.value.brand,
        parsed.value.model,
        parsed.value.yearOfManufacture,
        parsed.value.equipmentDescription,
        parsed.value.condition,
        parsed.value.quantity,
      ]);

      await client.query(`
        INSERT INTO listings (
          id, slug, supplier_business_id, equipment_id, title, description, hire_rate, rate_unit,
          location_text, county, town, delivery_available, operator_available, status, published_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'published', now())
      `, [
        listingId,
        slug,
        supplierId,
        equipmentId,
        parsed.value.title,
        parsed.value.description,
        parsed.value.hireRate,
        parsed.value.rateUnit,
        parsed.value.locationText,
        parsed.value.county,
        parsed.value.town,
        parsed.value.deliveryAvailable,
        parsed.value.operatorAvailable,
      ]);

      for (const [index, image] of imageResult.images.entries()) {
        await client.query(`
          INSERT INTO listing_images (
            id, listing_id, storage_key, mime_type, file_size_bytes, display_order, is_primary
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [
          image.id,
          listingId,
          image.key,
          image.contentType,
          image.bytes.length,
          index,
          index === 0,
        ]);
      }

      await client.query(`
        INSERT INTO app_admin_audit_logs (actor_auth_user_id, action, entity_type, entity_id, details)
        VALUES ($1, 'listing.created', 'listing', $2, $3::jsonb)
      `, [
        access.user.id,
        listingId,
        JSON.stringify({ supplierBusinessId: supplierId, imageCount: imageResult.images.length }),
      ]);
      await client.query("COMMIT");
      transactionOpen = false;
      client.release();
      client = undefined;

      return Response.json({ listing: { id: listingId, slug, status: "published" } }, { status: 201 });
    } catch (error) {
      if (client) {
        try {
          await rollbackAndRelease(client, transactionOpen);
        } catch (rollbackError) {
          console.error("Could not roll back listing creation:", rollbackError);
        }
        client = undefined;
      }
      if (uploadedKeys.length) {
        try {
          await deleteListingImages(uploadedKeys);
        } catch (cleanupError) {
          console.error("Could not clean up unreferenced listing images:", cleanupError);
        }
      }
      throw error;
    } finally {
      if (client) client.release();
    }
  } catch (error) {
    console.error("POST /api/admin/suppliers/[supplierId]/listings failed:", error);
    return Response.json({ error: "Unable to create listing. Check the listing details and try again." }, { status: 500 });
  }
}
