import type { AnalyticsEventType } from "@prisma/client";
import { db } from "@/lib/db";
import { normalizeSearchTerm } from "@/lib/text";

export { normalizeSearchTerm };

/**
 * First-party, PII-free analytics (ARCHITECTURE.md §7). Events carry slugs
 * and normalized terms only — no user id, no IP, no fingerprint — and are
 * recorded server-side so readers download zero analytics JavaScript.
 * Recording is fire-and-forget: measurement must never break reading.
 */

export interface AnalyticsInput {
  type: AnalyticsEventType;
  path?: string;
  storySlug?: string;
  categorySlug?: string;
  locationSlug?: string;
  query?: string;
}

export function recordEvent(input: AnalyticsInput): void {
  const data = {
    type: input.type,
    path: input.path?.slice(0, 300),
    storySlug: input.storySlug?.slice(0, 120),
    categorySlug: input.categorySlug?.slice(0, 120),
    locationSlug: input.locationSlug?.slice(0, 120),
    query: input.query ? normalizeSearchTerm(input.query) : undefined,
  };
  void db.analyticsEvent.create({ data }).catch(() => {
    // Analytics failures are deliberately silent.
  });
}


