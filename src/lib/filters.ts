import { siteConfig } from "@/config/site";

/**
 * Homepage filter URLs stay clean: defaults are omitted, so "/" is the
 * canonical trending-global page and "/?type=technology" is Technology.
 */
export interface FilterState {
  location: string;
  newsType: string;
}

export function buildFilterHref(state: FilterState): string {
  const params = new URLSearchParams();
  if (state.newsType !== siteConfig.defaultFilters.newsType) {
    params.set("type", state.newsType);
  }
  if (state.location !== siteConfig.defaultFilters.location) {
    params.set("location", state.location);
  }
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
