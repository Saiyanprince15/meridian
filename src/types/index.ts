/** Shared cross-cutting types. Domain types come from @prisma/client. */

export const THEMES = ["system", "light", "dark", "newspaper"] as const;
export type ThemeName = (typeof THEMES)[number];

/**
 * The homepage "News Type" filter: the computed Trending/Breaking feed,
 * or any real category slug.
 */
export type NewsTypeFilter = "trending" | (string & {});

/** The homepage "Location" filter is a Location slug ("global" by default). */
export type LocationFilter = string;
