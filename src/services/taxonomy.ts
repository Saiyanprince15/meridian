import type { Category, Location } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Categories and the location tree. Framework-agnostic: plain functions over
 * Prisma, callable from server components, route handlers, or scripts.
 *
 * The location table is a single self-referential tree
 * (GLOBAL → COUNTRY → REGION → LOCAL) and stays small, so tree operations
 * load it once and work in memory rather than issuing recursive SQL.
 */

export function listCategories(): Promise<Category[]> {
  return db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
}

export function getCategoryBySlug(slug: string): Promise<Category | null> {
  return db.category.findUnique({ where: { slug } });
}

export function listLocations(): Promise<Location[]> {
  return db.location.findMany({ orderBy: [{ type: "asc" }, { name: "asc" }] });
}

export function getLocationBySlug(slug: string): Promise<Location | null> {
  return db.location.findUnique({ where: { slug } });
}

/**
 * All location ids at or below the given slug. Filtering by "United States"
 * must include Californian and San Franciscan stories — a story is tagged at
 * its most specific location, and filters widen from there.
 * Returns null for "global" (or unknown slugs), meaning "no location filter".
 */
export async function getLocationSubtreeIds(slug: string): Promise<string[] | null> {
  if (slug === "global") return null;
  const all = await listLocations();
  const root = all.find((location) => location.slug === slug);
  if (!root || root.type === "GLOBAL") return null;

  const childrenByParent = new Map<string, Location[]>();
  for (const location of all) {
    if (!location.parentId) continue;
    const siblings = childrenByParent.get(location.parentId) ?? [];
    siblings.push(location);
    childrenByParent.set(location.parentId, siblings);
  }

  const ids: string[] = [];
  const queue: Location[] = [root];
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    ids.push(current.id);
    queue.push(...(childrenByParent.get(current.id) ?? []));
  }
  return ids;
}

/** Root-first chain of ancestors for breadcrumbs: Global › US › California. */
export async function getLocationTrail(locationId: string): Promise<Location[]> {
  const all = await listLocations();
  const byId = new Map(all.map((location) => [location.id, location]));
  const trail: Location[] = [];
  let current = byId.get(locationId);
  while (current) {
    trail.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return trail;
}
