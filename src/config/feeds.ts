import type { FeedDefinition } from "@/services/feeds";

/**
 * Declarative feed configuration — the source of truth for what Meridian
 * ingests. The ingest runner upserts these into the FeedSource table (which
 * then also tracks runtime state) before every run, so editing this file and
 * re-running `npm run ingest` is the whole workflow.
 *
 * Ground rules for adding feeds:
 * - Use each publisher's official, public RSS/Atom endpoints and respect
 *   their terms. Meridian stores only the headline and a short excerpt, and
 *   always links readers out to the original — it never republishes bodies.
 * - categorySlug must exist (see prisma/seed.ts): technology, ai, business,
 *   politics, science, sports, entertainment, health, gaming, world.
 */
export const feedDefinitions: FeedDefinition[] = [
  {
    url: "https://feeds.bbci.co.uk/news/world/rss.xml",
    outletSlug: "bbc-news",
    outletName: "BBC News",
    homepageUrl: "https://www.bbc.com/news",
    categorySlug: "world",
  },
  {
    url: "https://feeds.bbci.co.uk/news/technology/rss.xml",
    outletSlug: "bbc-news",
    outletName: "BBC News",
    homepageUrl: "https://www.bbc.com/news",
    categorySlug: "technology",
  },
  {
    url: "https://feeds.bbci.co.uk/news/business/rss.xml",
    outletSlug: "bbc-news",
    outletName: "BBC News",
    homepageUrl: "https://www.bbc.com/news",
    categorySlug: "business",
  },
  {
    url: "https://www.theguardian.com/world/rss",
    outletSlug: "the-guardian",
    outletName: "The Guardian",
    homepageUrl: "https://www.theguardian.com",
    categorySlug: "world",
  },
  {
    url: "https://www.theverge.com/rss/index.xml",
    outletSlug: "the-verge",
    outletName: "The Verge",
    homepageUrl: "https://www.theverge.com",
    categorySlug: "technology",
  },
  {
    url: "https://feeds.arstechnica.com/arstechnica/index",
    outletSlug: "ars-technica",
    outletName: "Ars Technica",
    homepageUrl: "https://arstechnica.com",
    categorySlug: "technology",
  },
  {
    url: "https://feeds.npr.org/1001/rss.xml",
    outletSlug: "npr",
    outletName: "NPR",
    homepageUrl: "https://www.npr.org",
    categorySlug: "world",
  },
  {
    url: "https://www.sciencedaily.com/rss/all.xml",
    outletSlug: "sciencedaily",
    outletName: "ScienceDaily",
    homepageUrl: "https://www.sciencedaily.com",
    categorySlug: "science",
  },
  {
    url: "https://www.espn.com/espn/rss/news",
    outletSlug: "espn",
    outletName: "ESPN",
    homepageUrl: "https://www.espn.com",
    categorySlug: "sports",
  },
];
