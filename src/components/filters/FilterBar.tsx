import Link from "next/link";
import type { Category } from "@prisma/client";
import { buildFilterHref } from "@/lib/filters";
import { LocationSelect, type LocationOption } from "@/components/filters/LocationSelect";

/**
 * The two homepage filters (spec): News Type — the computed Trending feed
 * plus every category — and Location. Chips are plain links, so filtering
 * works without JavaScript and every combination has a shareable URL.
 */
export function FilterBar({
  categories,
  locations,
  currentType,
  currentLocation,
}: {
  categories: Category[];
  locations: LocationOption[];
  currentType: string;
  currentLocation: string;
}) {
  const chips = [
    { slug: "trending", name: "Trending" },
    ...categories.map((category) => ({ slug: category.slug, name: category.name })),
  ];

  return (
    <div className="border-b border-rule bg-background/95">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
        <nav aria-label="News type" className="min-w-0 flex-1">
          <ul className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {chips.map((chip) => {
              const isCurrent = chip.slug === currentType;
              return (
                <li key={chip.slug} className="shrink-0">
                  <Link
                    href={buildFilterHref({ location: currentLocation, newsType: chip.slug })}
                    aria-current={isCurrent ? "page" : undefined}
                    className={
                      isCurrent
                        ? "inline-block rounded-full bg-accent px-3.5 py-1.5 text-sm font-medium text-accent-ink"
                        : "inline-block rounded-full border border-rule px-3.5 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:border-accent hover:text-accent"
                    }
                  >
                    {chip.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <LocationSelect locations={locations} current={currentLocation} newsType={currentType} />
      </div>
    </div>
  );
}
