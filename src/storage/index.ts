import { env } from "@/lib/env";
import type { StorageProvider } from "./types";
import { localStorageProvider } from "./local";
import { s3StorageProvider } from "./s3";

export * from "./types";

export function getStorageProvider(): StorageProvider {
  switch (env.STORAGE_DRIVER) {
    case "local":
      return localStorageProvider;
    case "s3":
      return s3StorageProvider;
  }
}
