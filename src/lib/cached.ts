import { unstable_cache } from "next/cache";
import { listCategories, listLocations } from "@/services/taxonomy";

/**
 * Request-crossing cache for taxonomy (categories + locations). These tables
 * change rarely but were queried on every homepage render — with the database
 * in another region, that dominated filter-click latency. Cached lookups are
 * served from Vercel's data cache and revalidate every 5 minutes.
 *
 * App-layer on purpose: src/services stays framework-agnostic (no next/cache
 * imports there); scripts and the ingest pipeline keep hitting the DB fresh.
 * Only Date-free shapes are cached — unstable_cache JSON-serializes values,
 * which would silently turn Date fields into strings.
 */
export const getCachedTaxonomy = unstable_cache(
  async () => {
    const [categories, locations] = await Promise.all([listCategories(), listLocations()]);
    return { categories, locations };
  },
  ["taxonomy-v1"],
  { revalidate: 300 },
);
