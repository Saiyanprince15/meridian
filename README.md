# Meridian

A calm, trust-first news platform. No clickbait, no login required to read, original sources on every story, and AI that only summarizes — never opines, predicts, or invents. The full design rationale lives in [ARCHITECTURE.md](./ARCHITECTURE.md); production setup lives in [DEPLOYMENT.md](./DEPLOYMENT.md).

"Meridian" is a working name — change it in `src/config/site.ts` and `package.json`.

## Quickstart

Requires Node 20+ and Docker (or any PostgreSQL 15+ you point `DATABASE_URL` at).

```bash
cp .env.example .env        # defaults work for local dev
docker compose up -d        # local PostgreSQL on :5432
npm install
npm run db:migrate          # creates the schema (prompts for a migration name)
npm run db:fts              # search indexes (full-text + trigram)
npm run db:seed             # categories, locations, 2 sample stories
npm run dev                 # http://localhost:3000
```

Optional environment: OAuth credentials (`AUTH_GOOGLE_*` / `AUTH_GITHUB_*`) enable sign-in for bookmarks and history; an AI key (`ANTHROPIC_API_KEY` by default) enables summary generation through the ingestion service. Everything else works without them.

## Scripts

`npm run dev` / `build` / `start` for the app; `typecheck`, `lint`, and `test` (Vitest) for hygiene; `db:migrate`, `db:fts`, `db:seed`, `db:studio`, `db:generate`, `db:push` for the database; `ingest` to pull configured RSS/Atom feeds.

## Project status

All five phases are complete and verified (typecheck, lint, 23 unit tests, production build).

```
Phase 1  ✅  Architecture, folder structure, dependencies, configuration, database design
Phase 2  ✅  Auth (Auth.js), service layer, API, AI provider + storage adapters
Phase 3  ✅  Homepage: cards, hover reveal, location & news-type filters, search
Phase 4  ✅  Story page, perspectives, sources, history, bookmarks, read later
Phase 5  ✅  Themes incl. Newspaper mode, SEO, accessibility, legal pages, tests, deploy docs
```

## Layout

`src/app` holds routes and stays thin; business logic lives in `src/services`; `src/ai` and `src/storage` are vendor-neutral ports with adapters selected by environment variables; `src/lib` has the lazy Prisma singleton, validated env, and pure helpers; UI components live in `src/components`; the schema, seed, and search SQL live in `prisma/`. See ARCHITECTURE.md §3–§4 for the reasoning.

## Adding content

Two paths, one pipeline — everything flows through `src/services/ingestion.ts` (`createStory` → optional AI summary → thumbnail → `publishStory`), so the trust invariants (cited sources, audited summaries, source-first thumbnails) hold regardless of how a story enters.

**Automated (RSS/Atom):** feeds are declared in `src/config/feeds.ts` and run with

```bash
npm run ingest
```

The runner syncs feed definitions into the `FeedSource` table, fetches each enabled feed, skips already-ingested article URLs (dedupe rides on `Source.url` being unique, so re-running is always safe), and publishes new items with the feed's outlet, category, and a sanitized excerpt as the standfirst. If an AI key is configured, each story also gets a grounded summary; without one, stories publish with just the standfirst. In production, `/api/cron/ingest` (protected by `CRON_SECRET`) runs the same thing on a schedule — `vercel.json` ships an hourly Vercel Cron for it.

**Manual/editorial:** call the ingestion service functions from scripts — `prisma/seed.ts` doubles as a worked example, including the structured parts (key facts, timeline, perspectives) that feeds can't produce automatically.
