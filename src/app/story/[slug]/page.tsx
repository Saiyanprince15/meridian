import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRelatedStories, getStoryBySlug } from "@/services/stories";
import { env } from "@/lib/env";
import { getLocationTrail } from "@/services/taxonomy";
import { formatDateTime, timeAgo } from "@/lib/time";
import { StoryThumb } from "@/components/cards/StoryThumb";
import { StoryCard } from "@/components/cards/StoryCard";
import { KeyFacts } from "@/components/story/KeyFacts";
import { Timeline } from "@/components/story/Timeline";
import { Perspectives } from "@/components/story/Perspectives";
import { SourceList } from "@/components/story/SourceList";
import { LibraryButtons } from "@/components/story/LibraryButtons";
import { ReportIssueDialog } from "@/components/story/ReportIssueDialog";
import { ReadTracker } from "@/components/story/ReadTracker";
import { StoryJsonLd } from "@/components/story/StoryJsonLd";
import { FontSizeControl } from "@/components/theme/FontSizeControl";

/**
 * The story page. Statically rendered and revalidated (ISR): reading requires
 * no session, so the page can be cached and served fast. Per-reader state
 * (bookmarks) and view counting happen client-side after load.
 */
export const revalidate = 300;

/**
 * No slugs are prerendered at build (a build must not require a reachable
 * database); returning [] with dynamicParams on makes every story render on
 * first request and then be cached for `revalidate` seconds (ISR).
 */
export function generateStaticParams(): Array<{ slug: string }> {
  return [];
}

type Params = Promise<{ slug: string }>;

function summaryExcerpt(text: string): string {
  return text.length <= 155 ? text : `${text.slice(0, 152).trimEnd()}…`;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const story = await getStoryBySlug(slug);
  if (!story) return { title: "Story not found" };

  const description =
    story.standfirst ??
    (story.activeSummary ? summaryExcerpt(story.activeSummary.content) : undefined);

  return {
    title: story.headline,
    description,
    openGraph: {
      title: story.headline,
      description,
      type: "article",
      publishedTime: story.publishedAt?.toISOString(),
      modifiedTime: (story.lastUpdatedAt ?? story.publishedAt)?.toISOString(),
      images: story.thumbnailUrl ? [{ url: story.thumbnailUrl }] : undefined,
    },
    twitter: {
      card: story.thumbnailUrl ? "summary_large_image" : "summary",
      title: story.headline,
      description,
    },
  };
}

export default async function StoryPage({ params }: { params: Params }) {
  const { slug } = await params;
  const story = await getStoryBySlug(slug);
  if (!story) notFound();

  const [related, locationTrail] = await Promise.all([
    getRelatedStories(story),
    story.locationId ? getLocationTrail(story.locationId) : Promise.resolve([]),
  ]);

  const updated =
    story.lastUpdatedAt &&
    story.publishedAt &&
    story.lastUpdatedAt.getTime() > story.publishedAt.getTime()
      ? story.lastUpdatedAt
      : null;

  const placeName =
    story.eventLocation ?? locationTrail.map((location) => location.name).join(" › ");

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <StoryJsonLd story={story} url={`${env.SITE_URL}/story/${story.slug}`} />
      <ReadTracker storyId={story.id} storySlug={story.slug} />

      <nav className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
        <Link href={`/?type=${story.category.slug}`} className="font-semibold uppercase tracking-wider text-accent">
          {story.category.name}
        </Link>
        {placeName ? (
          <>
            <span aria-hidden>·</span>
            <span>{placeName}</span>
          </>
        ) : null}
      </nav>

      <h1 className="text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
        {story.headline}
      </h1>

      {story.standfirst ? (
        <p className="mt-3 text-lg leading-relaxed text-ink-muted">{story.standfirst}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-rule py-3 text-xs text-ink-muted">
        {story.publishedAt ? (
          <span>
            Published{" "}
            <time dateTime={story.publishedAt.toISOString()}>
              {formatDateTime(story.publishedAt)}
            </time>
          </span>
        ) : null}
        {updated ? (
          <span className="text-accent">
            · Updated <time dateTime={updated.toISOString()}>{timeAgo(updated)}</time>
          </span>
        ) : null}
        <span aria-hidden>·</span>
        <a href="#sources" className="hover:text-accent">
          {story.sources.length} {story.sources.length === 1 ? "source" : "sources"}
        </a>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <LibraryButtons storyId={story.id} />
        <ReportIssueDialog storyId={story.id} />
      </div>

      <div className="relative mt-6 aspect-video overflow-hidden rounded-xl border border-rule">
        <StoryThumb
          slug={story.slug}
          headline={story.headline}
          thumbnailUrl={story.thumbnailUrl}
          thumbnailKind={story.thumbnailKind}
          sizes="(min-width: 768px) 768px, 100vw"
          priority
        />
      </div>

      {story.activeSummary ? (
        <section aria-labelledby="summary-heading" className="mt-8">
          <div className="rounded-xl border border-rule bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2
                id="summary-heading"
                className="text-xs font-semibold uppercase tracking-wider text-ink-muted"
              >
                AI summary
              </h2>
              <FontSizeControl />
            </div>
            <p className="reading mt-2 text-ink">{story.activeSummary.content}</p>
            <p className="mt-3 border-t border-rule pt-2.5 text-xs text-ink-muted">
              Grounded only in the sources below · generated by {story.activeSummary.provider}/
              {story.activeSummary.model}. No opinions or predictions.
            </p>
          </div>
        </section>
      ) : null}

      {story.whyItMatters ? (
        <section aria-labelledby="why-heading" className="mt-8">
          <div className="rounded-xl border-l-2 border-accent bg-surface px-5 py-4">
            <h2 id="why-heading" className="text-sm font-semibold text-ink">
              Why it matters
            </h2>
            <p className="mt-1.5 leading-relaxed text-ink-muted">{story.whyItMatters}</p>
          </div>
        </section>
      ) : null}

      {story.background ? (
        <section aria-labelledby="background-heading" className="mt-8">
          <h2 id="background-heading" className="text-lg font-semibold tracking-tight text-ink">
            Background
          </h2>
          <p className="reading mt-2 text-ink">{story.background}</p>
        </section>
      ) : null}

      <KeyFacts facts={story.keyFacts} />
      <Timeline events={story.timeline} />

      {story.updates.length > 0 ? (
        <section aria-labelledby="updates-heading" className="mt-10">
          <h2 id="updates-heading" className="text-sm font-semibold uppercase tracking-wider text-ink-muted">
            Latest updates
          </h2>
          <div className="mt-3 space-y-3">
            {story.updates.map((update) => (
              <div key={update.id} className="rounded-lg border border-rule bg-surface p-4">
                <time
                  dateTime={update.postedAt.toISOString()}
                  className="text-xs font-medium uppercase tracking-wide text-ink-muted"
                >
                  {formatDateTime(update.postedAt)}
                </time>
                <p className="mt-1 leading-relaxed text-ink">{update.content}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <Perspectives perspectives={story.perspectives} />
      <SourceList sources={story.sources} />

      {related.length > 0 ? (
        <section aria-labelledby="related-heading" className="mt-12 border-t border-rule pt-8">
          <h2 id="related-heading" className="text-lg font-semibold tracking-tight text-ink">
            Related stories
          </h2>
          <div className="mt-4 grid grid-cols-1 items-start gap-6 sm:grid-cols-2">
            {related.map((relatedStory) => (
              <StoryCard key={relatedStory.id} story={relatedStory} />
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
