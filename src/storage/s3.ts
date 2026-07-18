import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "@/lib/env";
import type { StorageProvider, StoredObject } from "./types";

/**
 * S3-compatible storage driver (AWS S3, Cloudflare R2, MinIO, …).
 * Objects are written without ACLs — grant public reads via bucket policy or
 * serve through a CDN, and set S3_PUBLIC_BASE_URL to that public origin.
 */

let client: S3Client | null = null;

function getClient(): S3Client {
  if (client) return client;
  if (!env.S3_REGION || !env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
    throw new Error(
      "STORAGE_DRIVER=s3 requires S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY.",
    );
  }
  client = new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: Boolean(env.S3_ENDPOINT),
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });
  return client;
}

function publicUrlFor(key: string): string {
  if (env.S3_PUBLIC_BASE_URL) {
    return `${env.S3_PUBLIC_BASE_URL.replace(/\/$/, "")}/${key}`;
  }
  return `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com/${key}`;
}

export const s3StorageProvider: StorageProvider = {
  name: "s3",

  async put(key, bytes, contentType): Promise<StoredObject> {
    await getClient().send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        Body: bytes,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
    return { path: key, url: publicUrlFor(key) };
  },

  async delete(storedPath): Promise<void> {
    await getClient().send(
      new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: storedPath }),
    );
  },

  publicUrl(storedPath): string {
    return publicUrlFor(storedPath);
  },
};
