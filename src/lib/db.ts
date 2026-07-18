import { PrismaClient } from "@prisma/client";

/**
 * Prisma client singleton, instantiated lazily on first use.
 *
 * Two reasons for the laziness: in development Next.js hot reload re-evaluates
 * modules, and caching on globalThis prevents connection exhaustion; and
 * because the client is only created when a query actually runs, importing a
 * service for a pure unit test (or a build step that never touches the DB)
 * doesn't try to load the native query engine.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

function getClient(): PrismaClient {
  const existing = globalForPrisma.prisma ?? createClient();
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = existing;
  }
  return existing;
}

export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property, receiver) {
    return Reflect.get(getClient(), property, receiver);
  },
});
