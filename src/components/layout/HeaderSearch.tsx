import { Search } from "@/components/ui/icons";

/** Plain GET form — works without JavaScript, lands on /search?q=… */
export function HeaderSearch() {
  return (
    <form action="/search" role="search" className="relative">
      <label htmlFor="site-search" className="sr-only">
        Search stories
      </label>
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
        aria-hidden
      />
      <input
        id="site-search"
        name="q"
        type="search"
        placeholder="Search topics, people, places…"
        autoComplete="off"
        className="w-36 rounded-full border border-rule bg-background py-1.5 pl-8 pr-3 text-sm text-ink placeholder:text-ink-muted transition-[width] focus:w-56 focus:outline-none focus-visible:border-accent sm:w-52 sm:focus:w-72"
      />
    </form>
  );
}
