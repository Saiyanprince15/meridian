import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

/**
 * Deployment health check: GET /api/health
 *
 * Returns 200 when the app can serve readers (env valid, database reachable,
 * schema migrated), 503 with actionable hints otherwise. Reports booleans and
 * counts only — never values — so it is safe to leave publicly accessible.
 */
export const dynamic = "force-dynamic";

interface Check {
  ok: boolean;
  hint?: string;
  detail?: string | number;
}

export async function GET() {
  const checks: Record<string, Check> = {
    env_database_url: { ok: Boolean(env.DATABASE_URL) },
    env_site_url: { ok: Boolean(env.SITE_URL), detail: env.SITE_URL ? "set" : undefined },
    env_auth_secret: {
      ok: true,
      detail: env.AUTH_SECRET ? "set" : "not set — sign-in disabled, reading unaffected",
    },
  };

  // Database reachability.
  try {
    await db.$queryRaw`SELECT 1`;
    checks.database_reachable = { ok: true };
  } catch (error) {
    checks.database_reachable = {
      ok: false,
      hint:
        "Cannot connect to DATABASE_URL from this environment. Check host/credentials; " +
        "managed Postgres (Neon/Supabase) usually needs ?sslmode=require and, on " +
        "serverless, the pooled connection string.",
      detail: String(error instanceof Error ? error.message : error).slice(0, 200),
    };
  }

  // Schema migrated? (to_regclass returns null when the table doesn't exist.)
  if (checks.database_reachable?.ok) {
    try {
      const rows = await db.$queryRaw<Array<{ present: boolean }>>`
        SELECT to_regclass('public."Story"') IS NOT NULL AS present`;
      const migrated = rows[0]?.present === true;
      checks.schema_migrated = migrated
        ? { ok: true }
        : {
            ok: false,
            hint: 'Tables are missing. Run: npx prisma migrate deploy   (then optionally: npm run db:seed)',
          };

      if (migrated) {
        const count = await db.story.count({ where: { status: "PUBLISHED" } });
        checks.published_stories = {
          ok: true,
          detail: count,
          hint: count === 0 ? "Schema is ready but empty — run npm run db:seed or npm run ingest." : undefined,
        };
      }
    } catch (error) {
      checks.schema_migrated = {
        ok: false,
        detail: String(error instanceof Error ? error.message : error).slice(0, 200),
      };
    }
  }

  const healthy = Object.values(checks).every((check) => check.ok);
  return NextResponse.json(
    { status: healthy ? "ok" : "unhealthy", checks },
    { status: healthy ? 200 : 503 },
  );
}
