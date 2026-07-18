import type { Metadata } from "next";
import Link from "next/link";
import { firstParam } from "@/lib/filters";
import { recordEvent } from "@/services/analytics";
import { searchStories } from "@/services/search";
import { StoryCard } from "@/components/cards/StoryCard";
import { Search } from "@/components/ui/icons";

/**
 * Search (spec: topics, people, companies, countries, keywords).
 * Full-text with fuzzy fallback — see src/services/search.
 */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = {
  title: "Search",
  robots: { index: false },
};

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = firstParam(params.q) ?? "";
  const page = Math.max(1, Number(firstParam(params.page) ?? "1") || 1);
  const result = await searchStories(query, page);

  if (result.query) {
    recordEvent({ type: "SEARCH", path: "/search", query: result.query });
  }

  const nextHref = `/search?q=${encodeURIComponent(result.query)}&page=${page + 1}`;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Search</h1>

      <form action="/search" role="search" className="relative mt-5 max-w-xl">
        <label htmlFor="search-page-input" className="sr-only">
          Search stories
        </label>
        <Search
          className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted"
          aria-hidden
        />
        <input
          id="search-page-input"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="Topics, people, companies, places…"
          autoComplete="off"
          autoFocus={!query}
          className="w-full rounded-full border border-rule bg-surface py-3 pl-12 pr-4 text-base text-ink placeholder:text-ink-muted focus:outline-none focus-visible:border-accent"
        />
      </form>

      {result.query.length < 2 ? (
        <p className="mt-10 text-sm text-ink-muted">
          Type at least two characters to search published stories.
        </p>
      ) : result.stories.length === 0 ? (
        <div className="mt-12">
          <p className="text-lg font-medium text-ink">
            No stories match “{result.query}”
          </p>
          <p className="mt-2 text-sm text-ink-muted">
            Try a broader term, a person or company name, or a place.
          </p>
        </div>
      ) : (
        <>
          <p className="mt-8 text-sm text-ink-muted" aria-live="polite">
            {result.stories.length}
            {result.hasMore ? "+" : ""} {result.stories.length === 1 ? "story" : "stories"} for
            {" “"}
            {result.query}
            {"”"}
          </p>
          <div className="mt-4 grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {result.stories.map((story) => (
              <StoryCard key={story.id} story={story} />
            ))}
          </div>
          {result.hasMore ? (
            <div className="mt-10 text-center">
              <Link
                href={nextHref}
                className="inline-block rounded-full border border-rule px-6 py-2.5 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                More results
              </Link>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
