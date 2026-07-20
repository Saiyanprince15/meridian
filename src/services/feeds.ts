import type { FeedSource } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { parseFeed, type FeedItem } from "@/ingest/rss";
import { truncateSummary } from "@/ingest/sanitize";
import { fetchOgImage } from "@/ingest/ogImage";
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
 * Built to survive serverless execution limits (the failure mode observed in
 * production: sequential feeds + per-item AI calls exceeded the platform's
 * function timeout, so only the alphabetically-first feed ever ran and
 * stories were stranded unpublished mid-pipeline):
 *
 *  - **Time budget**: callers pass `budgetMs`; the runner stops cleanly
 *    between feeds/items instead of being killed mid-write.
 *  - **Fair rotation**: feeds are processed least-recently-fetched first, so
 *    even short budgets cover every feed across successive runs.
 *  - **Publish-first ordering**: a story is published before the (slow,
 *    optional) AI summary is attempted — a hard kill can no longer strand
 *    invisible drafts.
 *  - **Draft resume**: strays from previously killed runs are detected via
 *    their source URL and published on the next pass.
 *  - Dedupe rides on `Source.url @unique`; re-running is always safe.
 *  - Only titles and short sanitized excerpts are stored — never bodies.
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
  status: "ok" | "partial" | "deferred" | "error";
  created: number;
  skipped: number;
  failed: number;
  message?: string;
}

export interface IngestOptions {
  /** Wall-clock budget for the whole run; omit for no limit (CLI). */
  budgetMs?: number;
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

type IngestState =
  | { kind: "new" }
  | { kind: "published" }
  | { kind: "draft"; storyId: string };

/** What, if anything, already exists for this article URL. */
async function existingStateFor(url: string): Promise<IngestState> {
  const existing = await db.source.findUnique({
    where: { url },
    select: {
      stories: {
        select: { story: { select: { id: true, status: true } } },
        take: 1,
      },
    },
  });
  const story = existing?.stories[0]?.story;
  if (!story) return { kind: "new" };
  if (story.status === "DRAFT") return { kind: "draft", storyId: story.id };
  return { kind: "published" };
}

async function ingestItem(
  feed: FeedSource,
  item: FeedItem,
  deadline: number,
): Promise<"created" | "skipped"> {
  const state = await existingStateFor(item.link);
  if (state.kind === "published") return "skipped";

  // Resume a draft stranded by a previously killed run.
  if (state.kind === "draft") {
    await publishStory(state.storyId);
    return "created";
  }

  // No image in the feed? The article's own og:image almost always has one.
  if (!item.imageUrl && deadline - Date.now() > 8_000) {
    item.imageUrl = await fetchOgImage(item.link, `MeridianBot/1.0 (+${env.SITE_URL})`);
  }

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

  try {
    await ensureThumbnail(story.id);
  } catch (error) {
    console.warn(`  thumbnail skipped for "${item.title.slice(0, 60)}": ${String(error).slice(0, 160)}`);
  }

  // Publish BEFORE the AI summary: readers see the story even if the run is
  // killed or the provider is slow. The summary upgrades it afterwards.
  await publishStory(story.id);

  const summaryBudgetLeft = deadline - Date.now() > 5_000;
  if (summarizerConfigured() && item.summary && summaryBudgetLeft) {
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

  return "created";
}

export async function ingestFeedSource(
  feed: FeedSource,
  deadline: number = Number.POSITIVE_INFINITY,
): Promise<FeedRunResult> {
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
      if (Date.now() >= deadline) {
        result.status = "partial";
        result.message = "stopped at time budget";
        break;
      }
      try {
        const outcome = await ingestItem(feed, item, deadline);
        if (outcome === "created") result.created += 1;
        else result.skipped += 1;
      } catch (error) {
        result.failed += 1;
        console.warn(`  item failed (${item.link}): ${String(error).slice(0, 200)}`);
      }
    }
    if (result.failed > 0 && result.status === "ok") {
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
        result.status === "error"
          ? `error: ${result.message}`
          : `${result.status}: +${result.created} new, ${result.skipped} known${
              result.failed ? `, ${result.failed} failed` : ""
            }`,
    },
  });

  return result;
}

/**
 * Run enabled feeds, least-recently-fetched first, within the time budget.
 * Feeds that don't fit are reported as "deferred" and lead the next run.
 */
export async function ingestAllFeeds(options: IngestOptions = {}): Promise<FeedRunResult[]> {
  const deadline =
    options.budgetMs === undefined ? Number.POSITIVE_INFINITY : Date.now() + options.budgetMs;

  const feeds = await db.feedSource.findMany({
    where: { enabled: true },
    orderBy: [{ lastFetchedAt: { sort: "asc", nulls: "first" } }, { outletName: "asc" }],
  });

  const results: FeedRunResult[] = [];
  for (const feed of feeds) {
    if (Date.now() >= deadline) {
      results.push({
        feedUrl: feed.url,
        outlet: feed.outletName,
        status: "deferred",
        created: 0,
        skipped: 0,
        failed: 0,
        message: "time budget exhausted — will lead the next run",
      });
      continue;
    }
    results.push(await ingestFeedSource(feed, deadline));
  }
  return results;
}
