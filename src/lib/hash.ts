import { createHash } from "node:crypto";

/** Stable SHA-256 over JSON-serializable input (used for summary audit hashes). */
export function sha256Json(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
