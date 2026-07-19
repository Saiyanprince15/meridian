import type { FeedSource } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { parseFeed, type FeedItem } from "@/ingest/rss";
import { truncateSummary } from "@/ingest/sanitize";
import {
  createStory,
  ensureThumbnail,
  publishStory,
  regenerateSummary,
} from "@/services/ingestion";

/**
 * Automated feed ingestion. This module only fetches, dedupes, and adapts —
 * every story still enters through the same editorial pipeline as manual
 * content (src/services/ingestion.ts), so all trust invariants hold:
 * cited sources, audited AI summaries, the source-first thumbnail policy.
 *
 * Design notes:
 * - Dedupe rides on `Source.url @unique`: if an article URL is already
 *   attached to a story, the item is skipped. Re-running is always safe.
 * - Only the item's title and short description are stored (standfirst +
 *   summarizer grounding). Full article text is never fetched or kept.
 * - Feeds are processed sequentially and per-item errors are isolated, so
 *   one bad feed or malformed item never blocks the rest of the run.
 */

export interface FeedDefinition {
  url: string;
  outletSlug: string;
  outletName: string;
  homepageUrl?: string;
  categorySlug: string;
  locationSlug?: string;
  enabled?: boolean;
  maxItems?: number;
}

export interface FeedRunResult {
  feedUrl: string;
  outlet: string;
  status: "ok" | "error";
  created: number;
  skipped: number;
  failed: number;
  message?: string;
}

const FETCH_TIMEOUT_MS = 20_000;

/** Upsert declarative feed definitions (src/config/feeds.ts) into the DB. */
export async function syncFeedsFromConfig(definitions: FeedDefinition[]): Promise<void> {
  for (const definition of definitions) {
    const data = {
      outletSlug: definition.outletSlug,
      outletName: definition.outletName,
      homepageUrl: definition.homepageUrl,
      categorySlug: definition.categorySlug,
      locationSlug: definition.locationSlug,
      enabled: definition.enabled ?? true,
      maxItems: definition.maxItems ?? 8,
    };
    await db.feedSource.upsert({
      where: { url: definition.url },
      create: { url: definition.url, ...data },
      update: data,
    });
  }
}

export async function fetchFeedXml(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      "user-agent": `MeridianBot/1.0 (+${env.SITE_URL})`,
      accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    redirect: "follow",
  });
  if (!response.ok) {
    throw new Error(`Feed responded ${response.status}`);
  }
  return response.text();
}

function summarizerConfigured(): boolean {
  switch (env.AI_PROVIDER) {
    case "anthropic":
      return Boolean(env.ANTHROPIC_API_KEY);
    case "openai":
      return Boolean(env.OPENAI_API_KEY);
    case "gemini":
      return Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY);
  }
}

/** True when this article URL is already attached to some story. */
async function alreadyIngested(url: string): Promise<boolean> {
  const existing = await db.source.findUnique({
    where: { url },
    select: { stories: { select: { storyId: true }, take: 1 } },
  });
  return (existing?.stories.length ?? 0) > 0;
}

async function ingestItem(feed: FeedSource, item: FeedItem): Promise<"created" | "skipped"> {
  if (await alreadyIngested(item.link)) return "skipped";

  const story = await createStory({
    headline: item.title,
    categorySlug: feed.categorySlug,
    locationSlug: feed.locationSlug ?? undefined,
    standfirst: item.summary ? truncateSummary(item.summary) : undefined,
    occurredAt: item.publishedAt,
    sources: [
      {
        url: item.link,
        title: item.title,
        author: item.author,
        publishedAt: item.publishedAt,
        imageUrl: item.imageUrl,
        isPrimary: true,
        outlet: {
          slug: feed.outletSlug,
          name: feed.outletName,
          homepageUrl: feed.homepageUrl ?? undefined,
        },
        excerpt: item.summary,
      },
    ],
  });

  // AI summary is optional: without a configured key the story still
  // publishes with its standfirst, and a later run of regenerateSummary can
  // add the summary. With a key, failures degrade the same way.
  if (summarizerConfigured() && item.summary) {
    try {
      const source = await db.source.findUnique({
        where: { url: item.link },
        select: { id: true },
      });
      if (source) {
        await regenerateSummary(story.id, [
          {
            sourceId: source.id,
            url: item.link,
            title: item.title,
            outletName: feed.outletName,
            excerpt: item.summary,
          },
        ]);
      }
    } catch (error) {
      console.warn(`  summary skipped for "${item.title.slice(0, 60)}": ${String(error).slice(0, 160)}`);
    }
  }

  try {
    await ensureThumbnail(story.id);
  } catch (error) {
    console.warn(`  thumbnail skipped for "${item.title.slice(0, 60)}": ${String(error).slice(0, 160)}`);
  }

  await publishStory(story.id);
  return "created";
}

export async function ingestFeedSource(feed: FeedSource): Promise<FeedRunResult> {
  const result: FeedRunResult = {
    feedUrl: feed.url,
    outlet: feed.outletName,
    status: "ok",
    created: 0,
    skipped: 0,
    failed: 0,
  };

  try {
    const xml = await fetchFeedXml(feed.url);
    const parsed = parseFeed(xml);
    const items = parsed.items.slice(0, feed.maxItems);

    for (const item of items) {
      try {
        const outcome = await ingestItem(feed, item);
        if (outcome === "created") result.created += 1;
        else result.skipped += 1;
      } catch (error) {
        result.failed += 1;
        console.warn(`  item failed (${item.link}): ${String(error).slice(0, 200)}`);
      }
    }
    if (result.failed > 0) {
      result.message = `${result.failed} item(s) failed`;
    }
  } catch (error) {
    result.status = "error";
    result.message = String(error instanceof Error ? error.message : error).slice(0, 300);
  }

  await db.feedSource.update({
    where: { id: feed.id },
    data: {
      lastFetchedAt: new Date(),
      lastStatus:
        result.status === "ok"
          ? `ok: +${result.created} new, ${result.skipped} known${result.failed ? `, ${result.failed} failed` : ""}`
          : `error: ${result.message}`,
    },
  });

  return result;
}

/** Run every enabled feed, sequentially, with per-feed error isolation. */
export async function ingestAllFeeds(): Promise<FeedRunResult[]> {
  const feeds = await db.feedSource.findMany({
    where: { enabled: true },
    orderBy: { outletName: "asc" },
  });
  const results: FeedRunResult[] = [];
  for (const feed of feeds) {
    results.push(await ingestFeedSource(feed));
  }
  return results;
}
