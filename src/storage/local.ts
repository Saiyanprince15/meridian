import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageProvider, StoredObject } from "./types";

/**
 * Local storage driver: writes under public/generated so Next serves the
 * files statically. Development default; production should use the s3 driver.
 */

const ROOT = path.join(process.cwd(), "public", "generated");

function safeKey(key: string): string {
  const normalized = path.posix.normalize(key).replace(/^(\.\.\/?)+/, "");
  if (normalized.startsWith("/") || normalized.includes("..")) {
    throw new Error(`Refusing unsafe storage key: ${key}`);
  }
  return normalized;
}

export const localStorageProvider: StorageProvider = {
  name: "local",

  async put(key, bytes): Promise<StoredObject> {
    const relative = safeKey(key);
    const absolute = path.join(ROOT, relative);
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, bytes);
    return { path: relative, url: `/generated/${relative}` };
  },

  async delete(storedPath): Promise<void> {
    try {
      await unlink(path.join(ROOT, safeKey(storedPath)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  },

  publicUrl(storedPath): string {
    return `/generated/${safeKey(storedPath)}`;
  },
};
