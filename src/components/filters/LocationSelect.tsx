"use client";

import { useRouter } from "next/navigation";
import { buildFilterHref } from "@/lib/filters";

export interface LocationOption {
  slug: string;
  name: string;
  type: "GLOBAL" | "COUNTRY" | "REGION" | "LOCAL";
}

// Regions and local areas are hidden for now — the tree supports them, but
// V1 surfaces Global + countries only.
const GROUPS: Array<{ type: LocationOption["type"]; label: string }> = [
  { type: "COUNTRY", label: "Countries" },
];

/**
 * The Location filter (spec filter #1): Global by default, narrowing to
 * country / region / local. A styled native select — best keyboard and
 * screen-reader behavior for the size of this list, tiny JS footprint.
 */
export function LocationSelect({
  locations,
  current,
  newsType,
}: {
  locations: LocationOption[];
  current: string;
  newsType: string;
}) {
  const router = useRouter();

  return (
    <label className="flex shrink-0 items-center gap-2 text-sm text-ink-muted">
      <span className="hidden sm:inline">Location</span>
      <span className="sr-only sm:hidden">Location</span>
      <select
        value={current}
        onChange={(event) =>
          router.push(buildFilterHref({ location: event.target.value, newsType }))
        }
        className="rounded-full border border-rule bg-surface px-3 py-1.5 text-sm font-medium text-ink focus:outline-none focus-visible:border-accent"
      >
        <option value="global">Global</option>
        {GROUPS.map((group) => {
          const options = locations.filter((location) => location.type === group.type);
          if (options.length === 0) return null;
          return (
            <optgroup key={group.type} label={group.label}>
              {options.map((location) => (
                <option key={location.slug} value={location.slug}>
                  {location.name}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </label>
  );
}
