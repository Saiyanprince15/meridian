import { NextRequest, NextResponse } from "next/server";
import { feedDefinitions } from "@/config/feeds";
import { env } from "@/lib/env";
import { ingestAllFeeds, syncFeedsFromConfig } from "@/services/feeds";

/**
 * Scheduled ingestion endpoint, invoked by Vercel Cron (see vercel.json) or
 * any external scheduler. Protected by CRON_SECRET: Vercel sends it as
 * `Authorization: Bearer <secret>` automatically when the env var is set.
 * Without CRON_SECRET configured, the endpoint refuses to run in production.
 */
export const maxDuration = 60; // Hobby-plan ceiling; raise to 300 on Pro if feed count grows
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = env.CRON_SECRET;
  const header = request.headers.get("authorization");

  if (secret) {
    if (header !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Set CRON_SECRET to enable scheduled ingestion." },
      { status: 503 },
    );
  }

  await syncFeedsFromConfig(feedDefinitions);
  // Stay under the function's 60s ceiling with headroom for the response.
  const results = await ingestAllFeeds({ budgetMs: 45_000 });
  const created = results.reduce((total, result) => total + result.created, 0);

  return NextResponse.json({ created, feeds: results });
}
