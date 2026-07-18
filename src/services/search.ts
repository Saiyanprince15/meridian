import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PAGE_SIZE, storyCardSelect, type StoryCard } from "@/services/stories";
import { normalizeQuery } from "@/lib/text";

export { normalizeQuery };

/**
 * Search is Postgres-only in V1 (ARCHITECTURE.md §6): a weighted full-text
 * query that mirrors the expression GIN index in prisma/sql/fts.sql exactly
 * (so the planner uses it), with a pg_trgm similarity fallback that catches
 * fuzzy entity queries and typos ("Nvdia", "Jamshedpur").
 *
 * If the platform outgrows this, the seam is here: swap the internals for
 * Meilisearch/Typesense without touching any caller.
 */

export interface SearchResult {
  stories: StoryCard[];
  page: number;
  hasMore: boolean;
  query: string;
}

interface RankedId {
  id: string;
}

const FTS_EXPRESSION = Prisma.sql`(
  setweight(to_tsvector('english', coalesce(headline, '')), 'A') ||
  setweight(to_tsvector('english', coalesce(standfirst, '')), 'B') ||
  setweight(to_tsvector('english', coalesce("whyItMatters", '')), 'C') ||
  setweight(to_tsvector('english', coalesce(background, '')), 'D')
)`;

export async function searchStories(rawQuery: string, page = 1): Promise<SearchResult> {
  const query = normalizeQuery(rawQuery);
  const safePage = Math.max(1, page);
  if (query.length < 2) {
    return { stories: [], page: safePage, hasMore: false, query };
  }

  const offset = (safePage - 1) * PAGE_SIZE;
  const take = PAGE_SIZE + 1;

  let ranked = await db.$queryRaw<RankedId[]>(Prisma.sql`
    SELECT id
    FROM "Story"
    WHERE status = 'PUBLISHED'
      AND ${FTS_EXPRESSION} @@ websearch_to_tsquery('english', ${query})
    ORDER BY ts_rank(${FTS_EXPRESSION}, websearch_to_tsquery('english', ${query})) DESC,
      "publishedAt" DESC NULLS LAST
    OFFSET ${offset} LIMIT ${take}
  `);

  // Fuzzy fallback only when full-text finds nothing at all.
  if (ranked.length === 0 && safePage === 1) {
    ranked = await db.$queryRaw<RankedId[]>(Prisma.sql`
      SELECT id
      FROM "Story"
      WHERE status = 'PUBLISHED'
        AND similarity(headline, ${query}) > 0.22
      ORDER BY similarity(headline, ${query}) DESC, "publishedAt" DESC NULLS LAST
      LIMIT ${take}
    `);
  }

  const hasMore = ranked.length > PAGE_SIZE;
  const ids = ranked.slice(0, PAGE_SIZE).map((row) => row.id);
  if (ids.length === 0) {
    return { stories: [], page: safePage, hasMore: false, query };
  }

  const unordered = await db.story.findMany({
    where: { id: { in: ids } },
    select: storyCardSelect,
  });
  const byId = new Map(unordered.map((story) => [story.id, story]));
  const stories = ids.flatMap((id) => {
    const story = byId.get(id);
    return story ? [story] : [];
  });

  return { stories, page: safePage, hasMore, query };
}
