/**
 * Backfill thumbnails for published stories that have none:
 *
 *   npm run backfill:images
 *
 * For each imageless story, fetches the primary source article's
 * <meta property="og:image"> (same lookup the ingest pipeline now performs)
 * and stores it as a SOURCE thumbnail. Stories whose publishers expose no
 * image keep Meridian's placeholder art. Safe to re-run.
 */
import { PrismaClient } from "@prisma/client";
import { fetchOgImage } from "../src/ingest/ogImage";

const prisma = new PrismaClient();
const USER_AGENT = `MeridianBot/1.0 (+${process.env.SITE_URL ?? "https://meridian.example"})`;

async function main() {
  const stories = await prisma.story.findMany({
    where: { status: "PUBLISHED", thumbnailUrl: null },
    select: {
      id: true,
      slug: true,
      sources: {
        where: { isPrimary: true },
        select: { source: { select: { id: true, url: true } } },
        take: 1,
      },
    },
  });

  console.log(`${stories.length} published stor${stories.length === 1 ? "y" : "ies"} without a thumbnail.\n`);
  let updated = 0;

  for (const story of stories) {
    const source = story.sources[0]?.source;
    if (!source) {
      console.log(`  – ${story.slug}: no primary source, skipped`);
      continue;
    }
    const imageUrl = await fetchOgImage(source.url, USER_AGENT);
    if (!imageUrl) {
      console.log(`  – ${story.slug}: no og:image found (placeholder stays)`);
      continue;
    }
    await prisma.$transaction([
      prisma.story.update({
        where: { id: story.id },
        data: { thumbnailUrl: imageUrl, thumbnailKind: "SOURCE" },
      }),
      prisma.source.update({ where: { id: source.id }, data: { imageUrl } }),
    ]);
    updated += 1;
    console.log(`  ✓ ${story.slug}`);
  }

  console.log(`\nDone: ${updated} thumbnail${updated === 1 ? "" : "s"} added.`);
}

main()
  .catch((error) => {
    console.error("Backfill failed:", error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
