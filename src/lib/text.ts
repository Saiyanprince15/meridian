/**
 * Pure text normalizers shared by search and analytics. Kept dependency-free
 * (no DB import) so they can be reused and unit-tested in isolation.
 */

/** Trim, collapse internal whitespace, and cap length for a raw search query. */
export function normalizeQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, 120);
}

/** Lowercased, trimmed, whitespace-collapsed term for analytics storage. */
export function normalizeSearchTerm(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 200);
}
