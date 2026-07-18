import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

/**
 * Sitemap: core pages plus every published story. Wrapped in try/catch so a
 * build without a reachable database still succeeds (it just omits stories) —
 * important for CI and preview builds.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.SITE_URL.replace(/\/$/, "");
  const core: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/about`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];

  try {
    const stories = await db.story.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, lastUpdatedAt: true, publishedAt: true },
      orderBy: { publishedAt: "desc" },
      take: 5000,
    });
    return [
      ...core,
      ...stories.map((story) => ({
        url: `${base}/story/${story.slug}`,
        lastModified: story.lastUpdatedAt ?? story.publishedAt ?? undefined,
        changeFrequency: "daily" as const,
        priority: 0.7,
      })),
    ];
  } catch {
    return core;
  }
}
