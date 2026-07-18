import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getLocationSubtreeIds } from "@/services/taxonomy";

/**
 * Story reads. Two shapes cover the whole product:
 *   - `storyCardSelect`: everything a homepage/search/library card needs.
 *   - `storyDetailInclude`: the full composed story for the story page.
 *
 * "Trending / Breaking" is a computed feed, not a category: recent published
 * stories ranked by recency, views, and the isBreaking flag (§4.1).
 */

export const PAGE_SIZE = 12;

/** How many recent stories the trending ranker considers. */
const TRENDING_WINDOW = 96;

export const storyCardSelect = {
  id: true,
  slug: true,
  headline: true,
  standfirst: true,
  whyItMatters: true,
  isBreaking: true,
  eventLocation: true,
  occurredAt: true,
  publishedAt: true,
  lastUpdatedAt: true,
  thumbnailUrl: true,
  thumbnailKind: true,
  viewCount: true,
  category: { select: { slug: true, name: true } },
  location: { select: { slug: true, name: true } },
  activeSummary: { select: { content: true } },
  _count: { select: { sources: true } },
} satisfies Prisma.StorySelect;

export type StoryCard = Prisma.StoryGetPayload<{ select: typeof storyCardSelect }>;

export const storyDetailInclude = {
  category: true,
  location: true,
  activeSummary: true,
  activeThumbnail: true,
  sources: {
    orderBy: [{ isPrimary: "desc" }, { addedAt: "asc" }],
    include: { source: { include: { outlet: true } } },
  },
  keyFacts: {
    orderBy: { position: "asc" },
    include: { source: { select: { id: true, url: true, title: true } } },
  },
  timeline: {
    orderBy: { occurredAt: "asc" },
    include: { source: { select: { id: true, url: true, title: true } } },
  },
  updates: { orderBy: { postedAt: "desc" } },
  perspectives: {
    orderBy: { position: "asc" },
    include: {
      source: {
        select: { id: true, url: true, title: true, outlet: { select: { name: true } } },
      },
    },
  },
  relatedTo: {
    include: { relatedStory: { select: storyCardSelect } },
  },
} satisfies Prisma.StoryInclude;

export type StoryDetail = Prisma.StoryGetPayload<{ include: typeof storyDetailInclude }>;

/** Minimal fields the trending ranker needs — exported for unit tests. */
export interface Rankable {
  isBreaking: boolean;
  viewCount: number;
  publishedAt: Date | null;
}

/**
 * Trending score: breaking news gets a strong constant boost, views count
 * logarithmically (so one viral story cannot pin the feed), and everything
 * decays exponentially with age (~36 h half-life-ish horizon). Pure and
 * deterministic for a fixed `now`.
 */
export function trendingScore(story: Rankable, now: Date): number {
  const publishedAt = story.publishedAt ?? now;
  const ageHours = Math.max(0, (now.getTime() - publishedAt.getTime()) / 3_600_000);
  const recency = Math.exp(-ageHours / 36);
  const popularity = Math.log1p(story.viewCount) * 0.15;
  const breaking = story.isBreaking ? 1.25 : 0;
  return breaking + recency + popularity;
}

export function rankTrending<T extends Rankable>(stories: T[], now: Date = new Date()): T[] {
  return [...stories].sort((a, b) => trendingScore(b, now) - trendingScore(a, now));
}

export interface FeedFilters {
  /** Location slug; "global" (or unknown) means no location filter. */
  location: string;
  /** "trending" or a category slug. */
  newsType: string;
  page: number;
}

export interface FeedResult {
  stories: StoryCard[];
  page: number;
  hasMore: boolean;
}

export async function getHomepageFeed(filters: FeedFilters): Promise<FeedResult> {
  const page = Math.max(1, filters.page);
  const locationIds = await getLocationSubtreeIds(filters.location);

  const where: Prisma.StoryWhereInput = {
    status: "PUBLISHED",
    publishedAt: { not: null },
    ...(locationIds ? { locationId: { in: locationIds } } : {}),
  };

  if (filters.newsType !== "trending") {
    where.category = { slug: filters.newsType };
  }

  if (filters.newsType === "trending") {
    // Rank a recent window in memory, then paginate the ranked list.
    const window = await db.story.findMany({
      where,
      select: storyCardSelect,
      orderBy: { publishedAt: "desc" },
      take: TRENDING_WINDOW,
    });
    const ranked = rankTrending(window);
    const start = (page - 1) * PAGE_SIZE;
    return {
      stories: ranked.slice(start, start + PAGE_SIZE),
      page,
      hasMore: ranked.length > start + PAGE_SIZE,
    };
  }

  const stories = await db.story.findMany({
    where,
    select: storyCardSelect,
    orderBy: [{ publishedAt: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
  });
  return {
    stories: stories.slice(0, PAGE_SIZE),
    page,
    hasMore: stories.length > PAGE_SIZE,
  };
}

export function getStoryBySlug(slug: string): Promise<StoryDetail | null> {
  return db.story.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: storyDetailInclude,
  });
}

/** Related stories: explicit relations first, topped up from the same category. */
export async function getRelatedStories(story: StoryDetail, limit = 4): Promise<StoryCard[]> {
  const explicit = story.relatedTo
    .map((relation) => relation.relatedStory)
    .filter((related) => related.publishedAt !== null);
  if (explicit.length >= limit) return explicit.slice(0, limit);

  const fill = await db.story.findMany({
    where: {
      status: "PUBLISHED",
      categoryId: story.categoryId,
      id: { notIn: [story.id, ...explicit.map((related) => related.id)] },
    },
    select: storyCardSelect,
    orderBy: { publishedAt: "desc" },
    take: limit - explicit.length,
  });
  return [...explicit, ...fill];
}

/** Coarse view counter for trending; detailed events live in AnalyticsEvent. */
export async function incrementViewCount(slug: string): Promise<void> {
  await db.story.updateMany({
    where: { slug, status: "PUBLISHED" },
    data: { viewCount: { increment: 1 } },
  });
}
