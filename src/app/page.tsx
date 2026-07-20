import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { firstParam } from "@/lib/filters";
import { recordEvent } from "@/services/analytics";
import { getHomepageFeed } from "@/services/stories";
import { getCachedTaxonomy } from "@/lib/cached";
import { FilterBar } from "@/components/filters/FilterBar";
import { StoryCard } from "@/components/cards/StoryCard";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

interface ResolvedFilters {
  location: string;
  newsType: string;
  page: number;
}

async function resolveFilters(searchParams: SearchParams): Promise<ResolvedFilters> {
  const params = await searchParams;
  return {
    location: firstParam(params.location) ?? siteConfig.defaultFilters.location,
    newsType: firstParam(params.type) ?? siteConfig.defaultFilters.newsType,
    page: Math.max(1, Number(firstParam(params.page) ?? "1") || 1),
  };
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const filters = await resolveFilters(searchParams);
  if (filters.newsType === "trending" && filters.location === "global") {
    return {};
  }
  const { categories, locations } = await getCachedTaxonomy();
  const category =
    filters.newsType === "trending"
      ? null
      : categories.find((c) => c.slug === filters.newsType) ?? null;
  const location =
    filters.location === "global"
      ? null
      : locations.find((l) => l.slug === filters.location) ?? null;
  const parts = [
    category ? `${category.name} news` : "Trending news",
    location ? `in ${location.name}` : null,
  ].filter(Boolean);
  return { title: parts.join(" ") };
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const filters = await resolveFilters(searchParams);
  const [{ categories, locations }, feed] = await Promise.all([
    getCachedTaxonomy(),
    getHomepageFeed(filters),
  ]);

  const currentCategory = categories.find((category) => category.slug === filters.newsType);
  const newsType = currentCategory ? filters.newsType : "trending";
  const currentLocation = locations.find((location) => location.slug === filters.location);

  recordEvent({
    type: "PAGE_VIEW",
    path: "/",
    categorySlug: currentCategory?.slug,
    locationSlug:
      currentLocation && currentLocation.type !== "GLOBAL" ? currentLocation.slug : undefined,
  });

  const heading = currentCategory ? currentCategory.name : "Trending now";
  const locationSuffix =
    currentLocation && currentLocation.type !== "GLOBAL" ? ` · ${currentLocation.name}` : "";

  const nextPageParams = new URLSearchParams();
  if (newsType !== "trending") nextPageParams.set("type", newsType);
  if (filters.location !== "global") nextPageParams.set("location", filters.location);
  nextPageParams.set("page", String(filters.page + 1));

  return (
    <>
      <FilterBar
        categories={categories}
        locations={locations.filter((location) => location.type === "COUNTRY")}
        currentType={newsType}
        currentLocation={filters.location}
      />

      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          {heading}
          <span className="font-normal text-ink-muted">{locationSuffix}</span>
        </h1>

        {feed.stories.length === 0 ? (
          <div className="mt-16 text-center">
            <p className="text-lg font-medium text-ink">Nothing here yet</p>
            <p className="mt-2 text-sm text-ink-muted">
              No published stories match these filters right now.
            </p>
            <Link
              href="/"
              className="mt-6 inline-block rounded-full border border-rule px-5 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Back to trending
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {feed.stories.map((story, index) => (
                <StoryCard key={story.id} story={story} priority={index < 3} />
              ))}
            </div>

            {feed.hasMore ? (
              <div className="mt-10 text-center">
                <Link
                  href={`/?${nextPageParams.toString()}`}
                  className="inline-block rounded-full border border-rule px-6 py-2.5 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  More stories
                </Link>
              </div>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
