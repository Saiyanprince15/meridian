import Link from "next/link";
import type { StoryCard as StoryCardData } from "@/services/stories";
import { StoryThumb } from "@/components/cards/StoryThumb";
import { formatDate, timeAgo } from "@/lib/time";

/**
 * The homepage unit (spec: thumbnail on top; headline, short summary,
 * category, published time, last-updated, source count below). On pointer
 * hover — or keyboard focus within — the card expands to reveal extra
 * context, where/when, "Why it matters", and the two actions. The reveal is
 * a CSS grid-rows transition: no JavaScript, honors prefers-reduced-motion.
 */

function excerpt(story: StoryCardData): string {
  if (story.standfirst) return story.standfirst;
  const summary = story.activeSummary?.content ?? "";
  if (summary.length <= 150) return summary;
  return `${summary.slice(0, 147).trimEnd()}…`;
}

export function StoryCard({ story, priority = false }: { story: StoryCardData; priority?: boolean }) {
  const updated =
    story.lastUpdatedAt &&
    story.publishedAt &&
    story.lastUpdatedAt.getTime() > story.publishedAt.getTime()
      ? story.lastUpdatedAt
      : null;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-rule bg-surface transition-shadow duration-300 focus-within:shadow-lg hover:shadow-lg">
      <div className="relative aspect-video overflow-hidden border-b border-rule">
        <StoryThumb
          slug={story.slug}
          headline={story.headline}
          thumbnailUrl={story.thumbnailUrl}
          thumbnailKind={story.thumbnailKind}
          sizes="(min-width: 1024px) 384px, (min-width: 640px) 50vw, 100vw"
          priority={priority}
        />
        {story.isBreaking ? (
          <span className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-surface/95 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <span className="size-1.5 animate-pulse rounded-full bg-accent" aria-hidden />
            Breaking
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="mb-2 flex items-center gap-2 text-xs text-ink-muted">
          <span className="font-semibold uppercase tracking-wider text-accent">
            {story.category.name}
          </span>
          {story.publishedAt ? (
            <time dateTime={story.publishedAt.toISOString()}>{timeAgo(story.publishedAt)}</time>
          ) : null}
        </p>

        <h3 className="text-lg font-semibold leading-snug tracking-tight text-ink">
          <Link
            href={`/story/${story.slug}`}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {story.headline}
          </Link>
        </h3>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">
          {excerpt(story)}
        </p>

        <p className="mt-3 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
          <span>
            {story._count.sources} {story._count.sources === 1 ? "source" : "sources"}
          </span>
          {updated ? (
            <>
              <span aria-hidden>·</span>
              <span>
                Updated <time dateTime={updated.toISOString()}>{timeAgo(updated)}</time>
              </span>
            </>
          ) : null}
        </p>

        {/* Hover / focus reveal */}
        <div className="grid [grid-template-rows:0fr] transition-[grid-template-rows] duration-300 ease-out group-focus-within:[grid-template-rows:1fr] group-hover:[grid-template-rows:1fr]">
          <div className="overflow-hidden">
            <div className="mt-4 border-t border-rule pt-4">
              {story.whyItMatters ? (
                <div className="mb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Why it matters
                  </p>
                  <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-ink">
                    {story.whyItMatters}
                  </p>
                </div>
              ) : null}

              {story.eventLocation || story.occurredAt ? (
                <p className="mb-3 text-xs text-ink-muted">
                  {[story.eventLocation, story.occurredAt ? formatDate(story.occurredAt) : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}

              <div className="flex gap-2">
                <Link
                  href={`/story/${story.slug}`}
                  className="relative z-10 rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-ink transition-opacity hover:opacity-90"
                >
                  Read story
                </Link>
                <Link
                  href={`/story/${story.slug}#sources`}
                  className="relative z-10 rounded-full border border-rule px-4 py-1.5 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Open sources
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
