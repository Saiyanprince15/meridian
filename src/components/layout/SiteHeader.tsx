import Link from "next/link";
import { siteConfig } from "@/config/site";
import { AccountMenu } from "@/components/layout/AccountMenu";
import { HeaderSearch } from "@/components/layout/HeaderSearch";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

/**
 * Site-wide header. Deliberately session-free at render time so statically
 * cached pages stay static — the account menu hydrates its own state from
 * the session endpoint client-side.
 */
export function SiteHeader() {
  return (
    <header className="border-b border-rule bg-surface/85 backdrop-blur supports-backdrop-filter:bg-surface/70 sticky top-0 z-40">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="shrink-0 text-lg font-semibold tracking-tight text-ink"
        >
          {siteConfig.name}
          <span className="text-accent">.</span>
        </Link>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <HeaderSearch />
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
