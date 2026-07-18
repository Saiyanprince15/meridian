/**
 * Site-wide configuration. "Meridian" is a working name — change it here
 * (and in package.json) and it flows through the whole app.
 */
export const siteConfig = {
  name: "Meridian",
  tagline: "A calm, source-first way to read the news.",
  description:
    "News without clickbait: clear summaries, original sources on every story, and multiple perspectives — readable by anyone, no login required.",
  defaultFilters: {
    /** Location filter default per spec. */
    location: "global",
    /** "trending" is a computed feed, not a category — see ARCHITECTURE.md §4.1. */
    newsType: "trending",
  },
} as const;

export type SiteConfig = typeof siteConfig;
