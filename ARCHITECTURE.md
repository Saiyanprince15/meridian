# Meridian — Architecture (Phase 1)

Meridian is a calm, trust-first news platform. Readers get clear stories, every story links to its original sources, AI is limited to grounded summaries and fallback thumbnails, and nothing about the product is designed to maximize engagement. This document records the engineering decisions that make those principles structural rather than aspirational — so that later phases (and later contributors) cannot easily drift away from them.

"Meridian" is a working name. It lives in `src/config/site.ts` and `package.json`; changing it there renames the product everywhere.

## 1. How the principles constrain the engineering

Most of the spec's philosophy translates directly into architecture rather than into copywriting. Reading never requires login, so every read path is public and cacheable, and auth appears only around the library features (bookmarks, read-later, history, preference sync) — there is no middleware gate in front of content, and there never will be a "sign in to continue" wall because no route depends on a session to render a story. Trust requires that sources are never hidden, so sources are first-class rows joined to stories, and the story page cannot render without them. AI must never invent, so AI output is stored as versioned artifacts that record the provider, model, prompt version, and a hash of the exact material they were grounded in. Copyright and originality matter, so the schema has no field that could hold a source article's body: stories are composed of short, attributed, original statements plus links out.

Performance and calm are also structural. The stack renders on the server, ships minimal JavaScript, caches aggressively, and reserves client-side interactivity for the few places that need it (filters, theme toggle, the card hover reveal in Phase 3).

## 2. Stack and the two decisions the spec left open

The suggested stack is adopted: Next.js (App Router) with React and TypeScript in strict mode, Tailwind CSS v4, PostgreSQL with Prisma, deployed on Vercel or any Node host. Two choices the spec left open are resolved as follows.

**Auth: Auth.js (NextAuth v5) rather than Supabase Auth.** Auth.js keeps identity in the same PostgreSQL database as everything else, under our schema, with no second vendor and no user data leaving the system. Since auth is deliberately a thin convenience layer here — it only unlocks the library — the lighter, self-contained option wins. The Auth.js adapter tables (`Account`, `Session`, `VerificationToken`) are already in the schema so Phase 2 only wires configuration.

**Backend: Next.js Route Handlers plus a framework-agnostic service layer, rather than NestJS.** One deployable is simpler to operate and fits the read-heavy shape of a news site. The compromise that keeps this honest is the service layer: all business logic lives in `src/services/*` as plain TypeScript that imports the Prisma client and the AI/storage ports but knows nothing about Next.js. Route handlers and server components stay thin — parse input, call a service, shape the response. If scale ever justifies a separate backend, the services move into NestJS controllers with minimal change.

Versions are pinned to current releases (Next 16, React 19, Tailwind 4, Prisma 6, Zod 4). Prisma is intentionally held at the mature v6 line rather than the newer v7 to keep migration tooling and documentation friction low for contributors; upgrading later is a contained task.

## 3. System architecture

The application is layered, with dependencies pointing strictly downward:

```
app/ (routes, RSC pages, route handlers)   ← thin: parse, call, render
        │
services/ (stories, feed, search, library, analytics, trust)
        │
lib/ (db, env, auth) ── ai/ (port + adapters) ── storage/ (port + adapters)
        │
PostgreSQL
```

The `ai/` and `storage/` directories follow ports-and-adapters. `src/ai/types.ts` defines the `AiProvider` interface (summarize, generate fallback thumbnail — nothing more, by design); vendor SDKs live in `src/ai/providers/*` and are selected by the `AI_PROVIDER` environment variable through the factory in `src/ai/index.ts`. Storage works identically (`local` for development, any S3-compatible service in production). No vendor name appears outside its adapter.

Rendering and caching strategy, applied from Phase 3 onward: story pages are statically generated and revalidated by tag when a story changes, which makes the most-read pages effectively free and fast; the homepage feed renders on the server with short-interval revalidation per filter combination; search is dynamic; library pages are dynamic and per-user. Mutations (bookmark, read-later, issue reports) use server actions or route handlers that call services and revalidate the affected tags. This satisfies the SEO requirement (server-rendered HTML everywhere public) and the performance targets without client-side data-fetching machinery.

Notifications and advertising are excluded from V1 per spec, but nothing blocks them later: notifications would become another service plus a delivery adapter, and monetization slots would be ordinary components placed by layout decisions — no layout in this codebase is designed around ad units.

### Folder structure

```
meridian/
├── prisma/
│   ├── schema.prisma        # full data model (see §4)
│   ├── seed.ts              # taxonomy + two labeled sample stories
│   └── sql/fts.sql          # search indexes (see §6)
├── src/
│   ├── app/                 # routes; (reader) and (account) groups from Phase 2–3
│   │   ├── layout.tsx       # fonts, metadata, theme attribute
│   │   ├── page.tsx         # Phase 1 placeholder
│   │   └── globals.css      # Tailwind v4 + semantic theme tokens (see §5)
│   ├── components/          # ui/ cards/ story/ filters/ layout/ (Phases 3–4)
│   ├── services/            # business logic, framework-agnostic (Phase 2+)
│   ├── ai/                  # provider port, factory, adapters (Phase 2)
│   ├── storage/             # storage port, adapters (Phase 2)
│   ├── lib/                 # db singleton, validated env, auth config (Phase 2)
│   ├── hooks/               # client hooks (Phase 3+)
│   ├── config/              # site identity, defaults
│   └── types/               # cross-cutting types
├── docker-compose.yml       # local PostgreSQL
├── next.config.ts           # images, security headers
└── .env.example             # documented, validated by src/lib/env.ts
```

## 4. Data model

The schema (`prisma/schema.prisma`) is normalized and organized in clusters. One naming decision up front: the spec's "Articles" are modeled as **`Story`** — Meridian's own aggregated unit — so they can never be confused with **`Source`**, an external original article we cite. This vocabulary carries through the whole codebase and UI.

### 4.1 Taxonomy

`Category` holds the editorial sections (Technology, AI, Business, and so on, seeded in `prisma/seed.ts`). The homepage's default "Trending / Breaking" filter is deliberately *not* a category: trending is computed (recency plus view counts), and breaking is a flag on `Story` (`isBreaking`). Modeling it this way keeps categories honest — a story is always about something — while the default feed stays a ranking concern in the feed service.

`Location` is a single self-referential tree covering the spec's four levels through a `type` enum (`GLOBAL → COUNTRY → REGION → LOCAL`) and a `parentId`. Filtering by a location includes its subtree, so choosing a country naturally includes regional and local stories beneath it.

### 4.2 Sources and stories

`Outlet` is a publication; `Source` is one specific external article with its URL, title, author, publication time, and an optional image the outlet supplied. `StorySource` joins stories to sources, with `isPrimary` marking the source whose image serves as the story thumbnail. The visible "source count" is simply the count of these joins — never a stored number that could drift from the truth.

`Story` intentionally has **no body field**. A story is composed of structured, individually source-attributed parts: `KeyFact` rows (short original statements, each optionally citing a source), `TimelineEvent` rows (what happened when, cited), `StoryUpdate` rows (the visible "last updated" trail — `lastUpdatedAt` on the story is the editorial timestamp readers see, distinct from the row's `updatedAt`), and `Perspective` rows. Perspectives are the platform's defining feature, so they get real structure: a `kind` enum (government, official statement, industry, expert, international, news organization), the `holder` of the view, a neutral one-paragraph restatement, and a citation. `StoryRelation` links related stories. The only prose fields on a story are short and original by contract: `headline`, `standfirst` (the card summary), `background` (neutral context), and `whyItMatters` (the card hover reveal).

### 4.3 AI artifacts

`GeneratedSummary` and `GeneratedThumbnail` are append-only histories. Each row records the provider, model, prompt version, and — for summaries — an `inputHash` of the exact source material the generation was grounded in. The story points at its currently active artifact via `activeSummaryId` / `activeThumbnailId`, so promoting a regenerated summary is a pointer swap and the audit trail is never lost. `Story.thumbnailKind` distinguishes `SOURCE` images from `GENERATED` ones so the UI can always label AI-generated thumbnails as such.

### 4.4 Users and the library

`User`, `Account`, `Session`, and `VerificationToken` follow the Auth.js adapter shape. `UserPreference` syncs theme, font scale, and default filters. `Bookmark` and `ReadLaterItem` are composite-keyed join rows; `ReadingHistoryEntry` keeps one row per user-story pair with first/last read timestamps and a counter, which keeps history compact no matter how often someone rereads.

### 4.5 Trust and measurement

`IssueReport` backs the report-issue button on every story, with a reason enum and a lightweight triage status. `AnalyticsEvent` implements the spec's "basic analytics only" as a single first-party table that is deliberately relation-free and PII-free: it stores slugs rather than foreign keys, and there is no user id, no IP address, and no fingerprint. Page views, story views, searches, and filter changes are countable; individuals are not. Logged-in reading history lives separately in `ReadingHistoryEntry` because it is a user-facing feature the user controls, not tracking.

## 5. Theming

All three themes — Light, Dark, and Newspaper — are token swaps over one component tree. `globals.css` defines semantic tokens (`background`, `surface`, `ink`, `ink-muted`, `rule`, `accent`) per `data-theme` attribute and maps them into Tailwind v4 utilities via `@theme inline`, so components write `bg-surface text-ink border-rule` and never name a color. Newspaper mode is where this pays off: it swaps the palette to soft grey stock with an oxblood accent, switches the body face to the serif (`--font-body`), and lays a faint SVG-noise paper texture under the page — all without a parallel stylesheet. A tiny inline pre-paint script (`ThemeScript`) applies the saved theme and reading scale from localStorage before first paint — no flash, and, because no cookies are involved, statically cached pages stay static for every reader. Reduced-motion preferences are respected globally, and `--reading-scale` is the single knob the font-size control will turn.

Typefaces: curated system stacks rather than downloaded webfonts — a system sans for interface text and a Charter/Source Serif 4/Georgia stack for reading and Newspaper mode. On a news site, fonts are the largest render-blocking asset worth cutting: system stacks mean text paints instantly with zero font requests, and the whole decision lives in two CSS variables (`--font-ui`, `--font-serif-stack`) in `globals.css` if hosted faces are ever wanted.

## 6. Search

V1 search runs entirely in PostgreSQL — no external search service to operate or pay for. `prisma/sql/fts.sql` creates a weighted expression GIN index over headline, standfirst, why-it-matters, and background (headline weighted highest), plus `pg_trgm` trigram indexes on story headlines, outlet names, and location names for the fuzzy entity queries the spec calls out (people, companies, countries). The search service (`src/services/search.ts`) issues `$queryRaw` queries using the same expressions so the planner uses these indexes, blending ranked full-text matches with trigram similarity for short queries. If search volume ever outgrows this, the search service is the single seam where Meilisearch or Typesense would slot in.

## 7. Analytics and privacy posture

Analytics answer exactly the questions the spec asks — page views, popular stories, popular categories, search usage — through aggregate queries over `AnalyticsEvent`. Events are recorded server-side during rendering and mutation paths, which means no analytics JavaScript ships to readers at all. No cookies are set for guests, no IPs or user agents are stored, and there is nothing to consent-banner because nothing personal is collected. This is both the honest reading of "avoid invasive tracking" and a performance win.

## 8. SEO, performance, and accessibility groundwork

Everything public is server-rendered HTML; per-story metadata, Open Graph and Twitter cards, `NewsArticle` JSON-LD (whose `isBasedOn`/`citation` fields list the original source URLs — machine-readable grounding), the DB-backed sitemap, and robots.txt are implemented via Next's metadata APIs. Story pages are static with 5-minute ISR (`generateStaticParams` returns no build-time paths, so builds never require a reachable database — the sitemap likewise degrades gracefully). Client JavaScript is confined to interactive islands: theme toggle, font-size control, location select, account menu, library buttons, the report-issue dialog, and a view-tracking beacon; everything else, including the card hover reveal, is server-rendered HTML and CSS. Accessibility: semantic landmarks with a skip link, visible focus styles, `aria-current` filters, keyboard-reachable card reveal (`focus-within` mirrors hover), a native `<dialog>` for the report form, labeled AI imagery, and reduced-motion support.

Security headers (nosniff, frame denial, a conservative referrer policy) are set in `next.config.ts`; the image host allowlist is intentionally broad in development and should be tightened to outlet domains in production (see DEPLOYMENT.md).

## 9. Delivery status

All five phases are complete. Phase 1: architecture, structure, dependencies, configuration, database design. Phase 2: Auth.js wiring, the framework-agnostic service layer, the public read API and event beacon, the ingestion pipeline, AI provider adapters (Anthropic / OpenAI / Gemini over plain fetch, sharing one guarded prompt contract), and local/S3 storage adapters. Phase 3: homepage cards with the CSS-only hover/focus reveal, location and news-type filters with clean shareable URLs, and search. Phase 4: the full story page (AI summary with provenance, key facts, timeline, updates, perspectives grouped by kind, source list, related stories), bookmarks, read-later, history, sign-in, and issue reporting. Phase 5: three themes with a pre-paint script and reading-size control, JSON-LD/sitemap/robots, legal pages, unit tests, and deployment docs.

Post-delivery addition — automated feed ingestion: `src/ingest` holds a pure, fixture-tested RSS 2.0/Atom parser (fast-xml-parser underneath) and HTML sanitizers; `src/services/feeds.ts` fetches configured feeds and adapts items onto the *existing* editorial pipeline rather than a parallel path, so cited sources, summary audits, and the thumbnail policy apply to automated content identically. Feeds are declared in `src/config/feeds.ts`, synced into the `FeedSource` table (which also tracks per-feed runtime status), and deduped through `Source.url @unique`. Runs happen via `npm run ingest` or the `CRON_SECRET`-protected `/api/cron/ingest` endpoint on a Vercel Cron schedule. Only headlines and short sanitized excerpts are stored — article bodies are never fetched or republished.

Verified in this delivery: `tsc --noEmit` clean, ESLint clean, 36 unit tests passing (`npm test`), and a full `next build` succeeding without a database connection.
