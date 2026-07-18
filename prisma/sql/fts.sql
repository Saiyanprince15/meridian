-- ---------------------------------------------------------------------------
-- Meridian — search indexes (run once, after the first `prisma migrate dev`)
--
--   psql "$DATABASE_URL" -f prisma/sql/fts.sql
--
-- Search strategy (see ARCHITECTURE.md §6):
--   * Full-text search over headline / standfirst / background / whyItMatters
--     via an expression GIN index — no extra column, no trigger to maintain.
--   * pg_trgm for fuzzy matching on names of people, companies, and places.
--
-- Queries go through src/services/search (Phase 3) using prisma.$queryRaw
-- with the exact same expression so the planner uses these indexes.
-- ---------------------------------------------------------------------------

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Weighted full-text expression index. Headline weighs most, then the
-- standfirst, then supporting context.
CREATE INDEX IF NOT EXISTS story_fts_idx ON "Story" USING GIN (
  (
    setweight(to_tsvector('english', coalesce(headline, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(standfirst, '')), 'B') ||
    setweight(to_tsvector('english', coalesce("whyItMatters", '')), 'C') ||
    setweight(to_tsvector('english', coalesce(background, '')), 'D')
  )
);

-- Fuzzy matching for entity-style queries ("Nvdia", "Jamshedpur", "Boeing").
CREATE INDEX IF NOT EXISTS story_headline_trgm_idx
  ON "Story" USING GIN (headline gin_trgm_ops);

CREATE INDEX IF NOT EXISTS outlet_name_trgm_idx
  ON "Outlet" USING GIN (name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS location_name_trgm_idx
  ON "Location" USING GIN (name gin_trgm_ops);
