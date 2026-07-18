import { formatDate } from "@/lib/time";
import { ExternalLink } from "@/components/ui/icons";

interface SourceLink {
  isPrimary: boolean;
  source: {
    id: string;
    url: string;
    title: string;
    author: string | null;
    publishedAt: Date | null;
    outlet: { name: string; homepageUrl: string | null } | null;
  };
}

/**
 * Every original source, linked out (spec: source links, open in new tab).
 * Meridian never republishes source text — this is the trail back to the
 * original reporting, and the anchor the card’s "Open sources" jumps to.
 */
export function SourceList({ sources }: { sources: SourceLink[] }) {
  return (
    <section id="sources" aria-labelledby="sources-heading" className="mt-10 scroll-mt-20">
      <h2 id="sources-heading" className="text-lg font-semibold tracking-tight text-ink">
        Sources
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        {sources.length} original {sources.length === 1 ? "report" : "reports"}. Links open the
        publisher’s site in a new tab.
      </p>
      <ul className="mt-4 divide-y divide-rule border-y border-rule">
        {sources.map(({ source, isPrimary }) => (
          <li key={source.id}>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-3 py-3.5"
            >
              <ExternalLink
                className="mt-1 size-4 shrink-0 text-ink-muted group-hover:text-accent"
                aria-hidden
              />
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ink group-hover:text-accent">
                    {source.outlet?.name ?? "Source"}
                  </span>
                  {isPrimary ? (
                    <span className="rounded-sm bg-background px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-ink-muted">
                      Primary
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 block text-sm text-ink-muted">{source.title}</span>
                <span className="mt-0.5 block text-xs text-ink-muted">
                  {[source.author, source.publishedAt ? formatDate(source.publishedAt) : null]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
