import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { auth } from "@/auth";
import { firstParam } from "@/lib/filters";
import { formatDateTime, timeAgo } from "@/lib/time";
import {
  listBookmarks,
  listHistory,
  listReadLater,
  type HistoryEntry,
} from "@/services/library";
import { toggleBookmarkAction, toggleReadLaterAction, clearHistoryAction } from "@/app/actions/library";
import type { StoryCard } from "@/services/stories";
import { PlaceholderArt } from "@/components/cards/PlaceholderArt";

/**
 * The reader library: bookmarks, read-later, and history in one place.
 * Signed-out visitors get a gentle prompt rather than a wall — nothing here
 * is required to read Meridian.
 */

export const metadata: Metadata = {
  title: "Your library",
  robots: { index: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const TABS = [
  { key: "bookmarks", label: "Bookmarks" },
  { key: "later", label: "Read later" },
  { key: "history", label: "History" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function CompactRow({
  story,
  meta,
  action,
  actionLabel,
}: {
  story: StoryCard;
  meta?: string;
  action?: (formData: FormData) => void;
  actionLabel?: string;
}) {
  return (
    <li className="flex items-center gap-4 py-3">
      <Link
        href={`/story/${story.slug}`}
        className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md border border-rule"
      >
        {story.thumbnailUrl ? (
          <Image
            src={story.thumbnailUrl}
            alt=""
            fill
            sizes="96px"
            className="object-cover"
          />
        ) : (
          <PlaceholderArt seed={story.slug} />
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/story/${story.slug}`} className="block">
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            {story.category.name}
          </span>
          <span className="mt-0.5 block truncate text-sm font-medium text-ink hover:text-accent">
            {story.headline}
          </span>
        </Link>
        {meta ? <p className="mt-0.5 text-xs text-ink-muted">{meta}</p> : null}
      </div>
      {action ? (
        <form action={action}>
          <input type="hidden" name="storyId" value={story.id} />
          <button
            type="submit"
            className="shrink-0 rounded-full border border-rule px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-accent hover:text-accent"
          >
            {actionLabel}
          </button>
        </form>
      ) : null}
    </li>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="mt-10 rounded-xl border border-dashed border-rule py-12 text-center">
      <p className="text-sm text-ink-muted">{message}</p>
      <Link
        href="/"
        className="mt-4 inline-block rounded-full border border-rule px-4 py-1.5 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
      >
        Browse stories
      </Link>
    </div>
  );
}

export default async function LibraryPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await auth();

  if (!session?.user?.id) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Your library</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Sign in to save bookmarks, build a read-later list, and keep your reading history. It’s
          the one thing an account adds — reading itself is always open.
        </p>
        <Link
          href="/signin"
          className="mt-6 inline-block rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-ink"
        >
          Sign in
        </Link>
      </div>
    );
  }

  const params = await searchParams;
  const tab = (firstParam(params.tab) ?? "bookmarks") as TabKey;
  const userId = session.user.id;

  let bookmarks: StoryCard[] = [];
  let readLater: StoryCard[] = [];
  let history: HistoryEntry[] = [];
  if (tab === "later") readLater = await listReadLater(userId);
  else if (tab === "history") history = await listHistory(userId);
  else bookmarks = await listBookmarks(userId);

  async function removeBookmark(formData: FormData) {
    "use server";
    await toggleBookmarkAction(String(formData.get("storyId")));
  }
  async function removeReadLater(formData: FormData) {
    "use server";
    await toggleReadLaterAction(String(formData.get("storyId")));
  }
  async function clearAll() {
    "use server";
    await clearHistoryAction();
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Your library</h1>

      <nav aria-label="Library sections" className="mt-4 flex gap-1 border-b border-rule">
        {TABS.map((item) => {
          const isCurrent = item.key === tab;
          return (
            <Link
              key={item.key}
              href={`/library?tab=${item.key}`}
              aria-current={isCurrent ? "page" : undefined}
              className={
                isCurrent
                  ? "-mb-px border-b-2 border-accent px-4 py-2.5 text-sm font-medium text-ink"
                  : "-mb-px border-b-2 border-transparent px-4 py-2.5 text-sm font-medium text-ink-muted hover:text-ink"
              }
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {tab === "bookmarks" ? (
        bookmarks.length === 0 ? (
          <EmptyState message="No bookmarks yet. Tap Bookmark on any story to keep it here." />
        ) : (
          <ul className="mt-2 divide-y divide-rule">
            {bookmarks.map((story) => (
              <CompactRow
                key={story.id}
                story={story}
                meta={story.publishedAt ? timeAgo(story.publishedAt) : undefined}
                action={removeBookmark}
                actionLabel="Remove"
              />
            ))}
          </ul>
        )
      ) : null}

      {tab === "later" ? (
        readLater.length === 0 ? (
          <EmptyState message="Nothing saved to read later. Use Read later to build a queue." />
        ) : (
          <ul className="mt-2 divide-y divide-rule">
            {readLater.map((story) => (
              <CompactRow
                key={story.id}
                story={story}
                meta={story.publishedAt ? timeAgo(story.publishedAt) : undefined}
                action={removeReadLater}
                actionLabel="Remove"
              />
            ))}
          </ul>
        )
      ) : null}

      {tab === "history" ? (
        history.length === 0 ? (
          <EmptyState message="Your reading history will appear here as you read." />
        ) : (
          <>
            <div className="mt-3 flex justify-end">
              <form action={clearAll}>
                <button
                  type="submit"
                  className="rounded-full border border-rule px-3.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-accent hover:text-accent"
                >
                  Clear history
                </button>
              </form>
            </div>
            <ul className="mt-1 divide-y divide-rule">
              {history.map((entry) => (
                <CompactRow
                  key={entry.story.id}
                  story={entry.story}
                  meta={`Read ${timeAgo(entry.lastReadAt)}${
                    entry.readCount > 1 ? ` · ${entry.readCount} times` : ""
                  } · ${formatDateTime(entry.lastReadAt)}`}
                />
              ))}
            </ul>
          </>
        )
      ) : null}
    </div>
  );
}
