/**
 * Feed ingestion runner:
 *
 *   npm run ingest
 *
 * Syncs the declarative feed config into the database, then fetches every
 * enabled feed and pushes new items through the standard editorial pipeline
 * (createStory → optional AI summary → thumbnail → publish). Safe to re-run:
 * already-ingested article URLs are skipped.
 */
import { feedDefinitions } from "../src/config/feeds";
import { ingestAllFeeds, syncFeedsFromConfig } from "../src/services/feeds";
import { db } from "../src/lib/db";

async function main() {
  console.log(`Syncing ${feedDefinitions.length} feed definition(s)…`);
  await syncFeedsFromConfig(feedDefinitions);

  console.log("Fetching feeds…\n");
  const results = await ingestAllFeeds();

  let created = 0;
  for (const result of results) {
    created += result.created;
    const status =
      result.status === "ok"
        ? `+${result.created} new, ${result.skipped} known${result.failed ? `, ${result.failed} failed` : ""}`
        : `ERROR — ${result.message}`;
    console.log(`  ${result.outlet.padEnd(14)} ${status}  (${result.feedUrl})`);
  }

  console.log(`\nDone: ${created} new stor${created === 1 ? "y" : "ies"} published.`);
  const hardFailures = results.filter((result) => result.status === "error").length;
  if (hardFailures === results.length && results.length > 0) {
    process.exitCode = 1; // every feed failed — likely network/config problem
  }
}

main()
  .catch((error) => {
    console.error("Ingestion run failed:", error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
