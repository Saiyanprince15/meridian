/**
 * Applies prisma/sql/fts.sql (the full-text + trigram search indexes).
 * Run once after the first migration, and again if the index SQL changes:
 *
 *   npm run db:fts
 *
 * Uses executeRawUnsafe intentionally — this is trusted, developer-authored
 * DDL from a file in the repo, not user input.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

async function main() {
  const sql = readFileSync(path.join(process.cwd(), "prisma", "sql", "fts.sql"), "utf8");
  const statements = sql
    .split(";")
    .map((statement) => statement.replace(/--.*$/gm, "").trim())
    .filter((statement) => statement.length > 0);

  const prisma = new PrismaClient();
  try {
    for (const statement of statements) {
      await prisma.$executeRawUnsafe(statement);
      console.log("✓", statement.split("\n")[0]?.slice(0, 70));
    }
    console.log(`\nApplied ${statements.length} search index statements.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Failed to apply search indexes:", error);
  process.exit(1);
});
