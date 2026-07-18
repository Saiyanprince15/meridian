"use client";

import { useEffect } from "react";
import { markReadAction } from "@/app/actions/library";

/**
 * Fires once per story per tab session, after a short dwell so bounces
 * don't count: an anonymous STORY_VIEW beacon (analytics + trending), and —
 * only for signed-in readers — a reading-history entry via server action.
 */
export function ReadTracker({ storyId, storySlug }: { storyId: string; storySlug: string }) {
  useEffect(() => {
    const key = `meridian-read-${storySlug}`;
    if (sessionStorage.getItem(key)) return;

    const timer = window.setTimeout(() => {
      sessionStorage.setItem(key, "1");
      fetch("/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "STORY_VIEW",
          storySlug,
          path: `/story/${storySlug}`,
        }),
        keepalive: true,
      }).catch(() => undefined);
      void markReadAction(storyId).catch(() => undefined);
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [storyId, storySlug]);

  return null;
}
