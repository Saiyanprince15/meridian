/**
 * Storage port for generated thumbnails. Adapters (local disk for dev, any
 * S3-compatible service for production) are implemented in Phase 2.
 */
export interface StoredObject {
  /** Storage-internal path/key. */
  path: string;
  /** Publicly reachable URL. */
  url: string;
}

export interface StorageProvider {
  readonly name: "local" | "s3";
  put(key: string, bytes: Uint8Array, contentType: string): Promise<StoredObject>;
  delete(path: string): Promise<void>;
  publicUrl(path: string): string;
}
