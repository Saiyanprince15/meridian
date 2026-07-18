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

`npm run dev` / `build` / `start` for the app; `typecheck`, `lint`, and `test` (Vitest) for hygiene; `db:migrate`, `db:fts`, `db:seed`, `db:studio`, `db:generate`, `db:push` for the database.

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

V1 has no admin UI (the spec doesn't call for one). Stories enter through `src/services/ingestion.ts` — `createStory`, `regenerateSummary`, `ensureThumbnail`, `publishStory`, `postUpdate` — from scripts like `prisma/seed.ts`, which doubles as a worked example.
