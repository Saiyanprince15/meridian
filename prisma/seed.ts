/**
 * Meridian seed data.
 *
 * Seeds the taxonomy (categories + location tree) and two SAMPLE stories.
 * Optional sample content (SEED_SAMPLE_STORIES=true) is fictional and every source URL points at example.com —
 * we never fabricate real reporting, even in fixtures. The samples exist so
 * Phases 3–4 can build the homepage and story page against realistic shapes.
 *
 * Run: npm run db:seed   (idempotent — safe to run repeatedly)
 */

import { PrismaClient, LocationType, PerspectiveKind, StoryStatus } from "@prisma/client";

const prisma = new PrismaClient();

const categories = [
  { slug: "technology", name: "Technology", sortOrder: 1 },
  { slug: "ai", name: "AI", sortOrder: 2 },
  { slug: "business", name: "Business", sortOrder: 3 },
  { slug: "politics", name: "Politics", sortOrder: 4 },
  { slug: "science", name: "Science", sortOrder: 5 },
  { slug: "sports", name: "Sports", sortOrder: 6 },
  { slug: "entertainment", name: "Entertainment", sortOrder: 7 },
  { slug: "health", name: "Health", sortOrder: 8 },
  { slug: "gaming", name: "Gaming", sortOrder: 9 },
  { slug: "world", name: "World", sortOrder: 10 },
];

async function seedTaxonomy() {
  for (const c of categories) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, sortOrder: c.sortOrder },
      create: c,
    });
  }

  const global = await prisma.location.upsert({
    where: { slug: "global" },
    update: {},
    create: { slug: "global", name: "Global", type: LocationType.GLOBAL },
  });

  // Countries around the world. The tree supports REGION/LOCAL levels too,
  // but V1 surfaces Global + countries only (see LocationSelect).
  const countries: Array<[slug: string, name: string, code: string]> = [
    ["india", "India", "IN"],
    ["united-states", "United States", "US"],
    ["united-kingdom", "United Kingdom", "GB"],
    ["china", "China", "CN"],
    ["japan", "Japan", "JP"],
    ["germany", "Germany", "DE"],
    ["france", "France", "FR"],
    ["brazil", "Brazil", "BR"],
    ["australia", "Australia", "AU"],
    ["canada", "Canada", "CA"],
    ["russia", "Russia", "RU"],
    ["south-korea", "South Korea", "KR"],
    ["south-africa", "South Africa", "ZA"],
    ["nigeria", "Nigeria", "NG"],
    ["mexico", "Mexico", "MX"],
    ["united-arab-emirates", "United Arab Emirates", "AE"],
  ];
  for (const [slug, name, countryCode] of countries) {
    await prisma.location.upsert({
      where: { slug },
      update: { parentId: global.id },
      create: { slug, name, type: LocationType.COUNTRY, countryCode, parentId: global.id },
    });
  }

  return { global };
}

async function seedSampleStories(globalLocationId: string) {
  // Fictional outlets. Real outlets are created automatically by feed ingestion (`npm run ingest`).
  const wire = await prisma.outlet.upsert({
    where: { slug: "sample-wire" },
    update: {},
    create: { slug: "sample-wire", name: "Sample Wire", homepageUrl: "https://example.com/wire" },
  });
  const times = await prisma.outlet.upsert({
    where: { slug: "example-times" },
    update: {},
    create: { slug: "example-times", name: "The Example Times", homepageUrl: "https://example.com/times" },
  });
  const gazette = await prisma.outlet.upsert({
    where: { slug: "demo-gazette" },
    update: {},
    create: { slug: "demo-gazette", name: "Demo Gazette", homepageUrl: "https://example.com/gazette" },
  });

  const tech = await prisma.category.findUniqueOrThrow({ where: { slug: "technology" } });
  const science = await prisma.category.findUniqueOrThrow({ where: { slug: "science" } });

  // ---- Sample story 1 -----------------------------------------------------
  if (!(await prisma.story.findUnique({ where: { slug: "sample-undersea-cable-standard" } }))) {
    const s1 = await prisma.source.create({
      data: {
        url: "https://example.com/wire/cable-standard-announcement",
        title: "Consortium announces open standard for undersea cable monitoring",
        outletId: wire.id,
        publishedAt: new Date("2026-07-14T08:30:00Z"),
        imageUrl: "https://example.com/images/cable.jpg",
      },
    });
    const s2 = await prisma.source.create({
      data: {
        url: "https://example.com/times/cable-standard-analysis",
        title: "What a shared monitoring standard means for global connectivity",
        outletId: times.id,
        publishedAt: new Date("2026-07-14T13:05:00Z"),
      },
    });
    const s3 = await prisma.source.create({
      data: {
        url: "https://example.com/gazette/cable-operators-react",
        title: "Cable operators cautious on cost of new monitoring rules",
        outletId: gazette.id,
        publishedAt: new Date("2026-07-15T09:40:00Z"),
      },
    });

    await prisma.story.create({
      data: {
        slug: "sample-undersea-cable-standard",
        headline: "Industry group proposes shared standard for monitoring undersea internet cables",
        standfirst:
          "A consortium of telecom operators published an open technical standard for detecting damage to submarine cables, aiming to cut repair times.",
        background:
          "SAMPLE STORY (fictional, for development). Submarine cables carry the vast majority of intercontinental internet traffic, and faults can take weeks to locate and repair.",
        whyItMatters:
          "Faster fault detection could shorten internet disruptions that affect entire regions when cables are damaged.",
        status: StoryStatus.PUBLISHED,
        categoryId: tech.id,
        locationId: globalLocationId,
        eventLocation: "Global",
        occurredAt: new Date("2026-07-14T08:30:00Z"),
        publishedAt: new Date("2026-07-14T10:00:00Z"),
        lastUpdatedAt: new Date("2026-07-15T10:15:00Z"),
        thumbnailUrl: "https://example.com/images/cable.jpg",
        sources: {
          create: [
            { sourceId: s1.id, isPrimary: true },
            { sourceId: s2.id },
            { sourceId: s3.id },
          ],
        },
        keyFacts: {
          create: [
            { position: 1, content: "The proposed standard is published openly and free to implement.", sourceId: s1.id },
            { position: 2, content: "Twelve operators have signed on to pilot the standard this year.", sourceId: s1.id },
            { position: 3, content: "Some operators raised concerns about retrofit costs on older cables.", sourceId: s3.id },
          ],
        },
        timeline: {
          create: [
            {
              position: 1,
              occurredAt: new Date("2026-07-14T08:30:00Z"),
              title: "Standard announced",
              detail: "Consortium publishes the draft specification.",
              sourceId: s1.id,
            },
            {
              position: 2,
              occurredAt: new Date("2026-07-15T09:40:00Z"),
              title: "Operators respond",
              detail: "First operator reactions focus on implementation cost.",
              sourceId: s3.id,
            },
          ],
        },
        updates: {
          create: [{ content: "Added operator reactions and cost concerns.", postedAt: new Date("2026-07-15T10:15:00Z") }],
        },
        perspectives: {
          create: [
            {
              position: 1,
              kind: PerspectiveKind.INDUSTRY,
              holder: "Consortium spokesperson",
              summary: "Presents the standard as a way to cut average repair time significantly.",
              sourceId: s1.id,
            },
            {
              position: 2,
              kind: PerspectiveKind.EXPERT,
              holder: "Independent network analysts",
              summary: "Broadly positive, but note adoption depends on older cables being retrofitted.",
              sourceId: s2.id,
            },
            {
              position: 3,
              kind: PerspectiveKind.NEWS_ORGANIZATION,
              holder: "Demo Gazette",
              summary: "Emphasizes operator caution about who pays for the upgrades.",
              sourceId: s3.id,
            },
          ],
        },
      },
    });
  }

  // ---- Sample story 2 -----------------------------------------------------
  if (!(await prisma.story.findUnique({ where: { slug: "sample-coral-restoration-results" } }))) {
    const s4 = await prisma.source.create({
      data: {
        url: "https://example.com/wire/coral-study-results",
        title: "Five-year coral restoration trial reports survival gains",
        outletId: wire.id,
        publishedAt: new Date("2026-07-12T06:00:00Z"),
      },
    });
    const s5 = await prisma.source.create({
      data: {
        url: "https://example.com/times/coral-study-context",
        title: "Restoration helps, but scientists warn it is no substitute for emissions cuts",
        outletId: times.id,
        publishedAt: new Date("2026-07-12T15:20:00Z"),
      },
    });

    await prisma.story.create({
      data: {
        slug: "sample-coral-restoration-results",
        headline: "Long-running coral restoration trial reports higher survival on treated reefs",
        standfirst:
          "Researchers behind a five-year restoration program report meaningfully higher coral survival on treated reef sections than on untreated controls.",
        background:
          "SAMPLE STORY (fictional, for development). Reef restoration programs transplant nursery-grown coral onto damaged reefs; long-term results have historically been mixed.",
        whyItMatters:
          "Reefs support fisheries and coastal protection for hundreds of millions of people; evidence on what restoration can and cannot achieve shapes where funding goes.",
        status: StoryStatus.PUBLISHED,
        categoryId: science.id,
        locationId: globalLocationId,
        eventLocation: "Global",
        occurredAt: new Date("2026-07-12T06:00:00Z"),
        publishedAt: new Date("2026-07-12T09:00:00Z"),
        lastUpdatedAt: new Date("2026-07-12T16:00:00Z"),
        sources: {
          create: [{ sourceId: s4.id, isPrimary: true }, { sourceId: s5.id }],
        },
        keyFacts: {
          create: [
            { position: 1, content: "The trial tracked treated and untreated reef sections over five years.", sourceId: s4.id },
            { position: 2, content: "Researchers caution that restoration does not address ocean warming itself.", sourceId: s5.id },
          ],
        },
        perspectives: {
          create: [
            {
              position: 1,
              kind: PerspectiveKind.EXPERT,
              holder: "Study authors",
              summary: "Describe the survival gains as evidence restoration can work at reef scale.",
              sourceId: s4.id,
            },
            {
              position: 2,
              kind: PerspectiveKind.EXPERT,
              holder: "Outside marine scientists",
              summary: "Welcome the data while stressing restoration complements, not replaces, climate action.",
              sourceId: s5.id,
            },
          ],
        },
      },
    });
  }
}

async function main() {
  const { global } = await seedTaxonomy();
  // Fictional demo content is opt-in only — real content comes from feed
  // ingestion (`npm run ingest`). Enable for local UI development with:
  //   SEED_SAMPLE_STORIES=true npm run db:seed
  if (process.env.SEED_SAMPLE_STORIES === "true") {
    await seedSampleStories(global.id);
  } else {
    console.log("Skipped fictional sample stories (set SEED_SAMPLE_STORIES=true to include).");
  }
  console.log("Seed complete: categories, locations, and 2 sample stories.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
