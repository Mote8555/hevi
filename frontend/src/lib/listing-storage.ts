import "server-only";

import {
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export const LISTING_IMAGE_BUCKET = "listing-images";

let client: S3Client | undefined;

export function isListingImageStorageConfigured(): boolean {
  return Boolean(
    process.env.AWS_REGION
    && process.env.AWS_ENDPOINT_URL_S3
    && process.env.AWS_ACCESS_KEY_ID
    && process.env.AWS_SECRET_ACCESS_KEY,
  );
}

function getS3Client(): S3Client {
  const region = process.env.AWS_REGION;
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!region || !endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error("Neon Object Storage credentials are required to serve listing images.");
  }

  if (!client) {
    client = new S3Client({
      region,
      endpoint,
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
      requestChecksumCalculation: "WHEN_REQUIRED",
    });
  }

  return client;
}

export function listingImageStorageKey(listingId: string, imageId: string, extension: string): string {
  return `listings/${listingId}/${imageId}.${extension}`;
}

export async function storeListingImage(
  key: string,
  bytes: Buffer,
  contentType: string,
): Promise<void> {
  await getS3Client().send(new PutObjectCommand({
    Bucket: LISTING_IMAGE_BUCKET,
    Key: key,
    Body: bytes,
    ContentType: contentType,
    CacheControl: "public, max-age=300, s-maxage=3600, immutable",
  }));
}

export async function deleteListingImages(keys: string[]): Promise<void> {
  if (!keys.length) return;
  const result = await getS3Client().send(new DeleteObjectsCommand({
    Bucket: LISTING_IMAGE_BUCKET,
    Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: false },
  }));
  if (result.Errors?.length) {
    throw new Error(`Unable to remove ${result.Errors.length} unreferenced listing image object(s).`);
  }
}

export async function getListingImage(key: string) {
  return getS3Client().send(new GetObjectCommand({
    Bucket: LISTING_IMAGE_BUCKET,
    Key: key,
  }));
}
