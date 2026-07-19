# Deploying Meridian

Meridian is a standard Next.js 16 + PostgreSQL app: it runs anywhere Next runs (Vercel, a container, a VPS) with a Postgres 15+ database.

## 1. Database

Any managed PostgreSQL works — Neon, Supabase (database only), RDS, Cloud SQL, or your own. Then, from a machine that can reach it:

```bash
DATABASE_URL="postgres://…" npx prisma migrate deploy   # apply migrations
DATABASE_URL="postgres://…" npm run db:fts              # search indexes (idempotent)
DATABASE_URL="postgres://…" npm run db:seed             # optional sample content
```

The repo ships committed migrations (`prisma/migrations/`): the initial schema plus the search indexes. `migrate deploy` applies both — `db:fts` is optional after that (it re-applies `prisma/sql/fts.sql` idempotently, useful only if that file changes later).

If the target database already has tables from an earlier `prisma db push` (no migration history), either start from a fresh database or baseline it with `npx prisma migrate resolve --applied 20260719000000_init` before deploying.

**Managed-Postgres note:** Neon and Supabase require TLS — append `?sslmode=require` to `DATABASE_URL` if it isn't already there, and on serverless prefer their pooled connection string.

## 2. Environment variables

From `.env.example`:

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | Use the pooled connection string on serverless (Neon/Supabase poolers, or PgBouncer). |
| `SITE_URL` | yes | Canonical public origin, e.g. `https://news.example.com`. Used for metadata, sitemap, JSON-LD. |
| `AUTH_SECRET` | yes in prod | `npx auth secret` or `openssl rand -base64 32`. |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | optional | Enables Google sign-in. Callback: `{SITE_URL}/api/auth/callback/google`. |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | optional | Enables GitHub sign-in. Callback: `{SITE_URL}/api/auth/callback/github`. |
| `AI_PROVIDER` | optional | `anthropic` (default) \| `openai` \| `gemini`; pair with its `*_API_KEY`. Only used by the ingestion pipeline. |
| `AI_MODEL` / `AI_IMAGE_MODEL` | optional | Override per-provider defaults. |
| `STORAGE_DRIVER` | optional | `local` (default; writes `public/generated`) or `s3`. Use `s3` on serverless — local disk is ephemeral there. |
| `S3_*` | with `s3` | Works with AWS S3, Cloudflare R2, MinIO. Objects are written without ACLs; grant public reads via bucket policy/CDN and set `S3_PUBLIC_BASE_URL`. |

Reading requires none of the optional groups — the site is fully functional with just the first three.

## 3. Vercel

1. Import the repo; framework preset "Next.js" is correct as-is (`next build` runs `prisma generate` via the `postinstall` script — if your setup lacks one, set the build command to `prisma generate && next build`).
2. Add the environment variables above.
3. Run the database steps from §1 against the production database (locally or in CI — Vercel builds shouldn't run migrations).
4. Set `STORAGE_DRIVER=s3` if you use AI thumbnail generation.

Builds do not need database access: no story paths are prerendered at build (`generateStaticParams` returns `[]`; stories render on first request and cache for 5 minutes), and the sitemap falls back to core pages if the database is unreachable at build time.

## 4. Self-hosting

```bash
npm ci
npx prisma generate
npm run build
npm start        # serves on :3000; put a reverse proxy with TLS in front
```

`trustHost` is enabled in the Auth.js config, so running behind a proxy works as long as the proxy forwards `Host`/`X-Forwarded-*` headers.

## 5. Production hardening checklist

- **Tighten image hosts.** `next.config.ts` allows all remote image hosts for development. Replace the wildcard `remotePatterns` with the outlet domains you actually ingest from (plus your S3 public host).
- **Backups**: enable point-in-time recovery on the database; it is the only stateful component (plus the S3 bucket if used).
- **Content entry**: ingestion functions (`src/services/ingestion.ts`) are invoked from scripts/jobs you control; they are not exposed over HTTP.
- **Analytics**: `AnalyticsEvent` grows unbounded by design simplicity; add a monthly cron to aggregate + prune if volume warrants.

## 6. Scheduled ingestion

`vercel.json` defines an hourly cron hitting `/api/cron/ingest`, which syncs `src/config/feeds.ts` and pulls every enabled feed. To enable it:

1. Set `CRON_SECRET` (e.g. `openssl rand -hex 32`) in the project's environment variables — Vercel Cron automatically sends it as a `Bearer` token, and the endpoint refuses to run in production without it.
2. Note plan limits: Vercel's Hobby plan runs crons at most once per day (it will downgrade the hourly schedule); Pro supports the hourly cadence. Any external scheduler (GitHub Actions, cron on a VPS) works too — just call the endpoint with `Authorization: Bearer $CRON_SECRET`.
3. Run migrations first (§1) — ingestion needs the `FeedSource` table.

One-off/manual runs from anywhere with DB access: `DATABASE_URL=… npm run ingest`.

| Variable | Required | Notes |
| --- | --- | --- |
| `CRON_SECRET` | for scheduled ingestion | Protects `/api/cron/ingest`. |

## 7. Verifying a deployment

- `/` renders the trending feed; filters produce shareable URLs.
- A story page shows the AI-summary provenance line, sources open in new tabs, and `view-source` contains the `NewsArticle` JSON-LD.
- `/sitemap.xml` lists stories; `/robots.txt` points at it.
- **`/api/health` returns 200** with `"status": "ok"` — if the site 500s, hit this first: it reports (without leaking values) whether env vars are set, the database is reachable, the schema is migrated, and how many stories are published, with a fix hint for each failing check.
- Sign-in appears only if OAuth vars are set; reading works signed out either way.
- `curl -H "Authorization: Bearer $CRON_SECRET" https://your-site/api/cron/ingest` returns per-feed results and populates the homepage.
