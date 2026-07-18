"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleBookmarkAction, toggleReadLaterAction } from "@/app/actions/library";
import { Bookmark, Clock } from "@/components/ui/icons";

/**
 * Bookmark / read-later controls. The page itself is statically cached, so
 * per-reader state hydrates from /api/library/state. Anonymous readers can
 * click too — they are routed to /signin, since these are exactly the
 * features an account exists to unlock.
 */
export function LibraryButtons({ storyId }: { storyId: string }) {
  const router = useRouter();
  const [bookmarked, setBookmarked] = useState(false);
  const [readLater, setReadLater] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/library/state?storyId=${encodeURIComponent(storyId)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((state: { authenticated: boolean; bookmarked?: boolean; readLater?: boolean } | null) => {
        if (cancelled || !state?.authenticated) return;
        setBookmarked(Boolean(state.bookmarked));
        setReadLater(Boolean(state.readLater));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [storyId]);

  function run(
    action: typeof toggleBookmarkAction,
    set: (value: boolean) => void,
    current: boolean,
  ) {
    startTransition(async () => {
      set(!current); // optimistic
      const result = await action(storyId);
      if (result.status === "unauthenticated") {
        set(current);
        router.push("/signin");
        return;
      }
      set(result.active);
    });
  }

  const baseClass =
    "flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors disabled:opacity-60";

  return (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={pending}
        aria-pressed={bookmarked}
        onClick={() => run(toggleBookmarkAction, setBookmarked, bookmarked)}
        className={`${baseClass} ${
          bookmarked
            ? "border-accent bg-accent text-accent-ink"
            : "border-rule text-ink hover:border-accent hover:text-accent"
        }`}
      >
        <Bookmark className="size-4" aria-hidden />
        {bookmarked ? "Bookmarked" : "Bookmark"}
      </button>
      <button
        type="button"
        disabled={pending}
        aria-pressed={readLater}
        onClick={() => run(toggleReadLaterAction, setReadLater, readLater)}
        className={`${baseClass} ${
          readLater
            ? "border-accent bg-accent text-accent-ink"
            : "border-rule text-ink hover:border-accent hover:text-accent"
        }`}
      >
        <Clock className="size-4" aria-hidden />
        {readLater ? "Saved for later" : "Read later"}
      </button>
    </div>
  );
}
