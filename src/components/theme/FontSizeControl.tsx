"use client";

import { useSyncExternalStore } from "react";
import {
  FONT_SCALE_MAX,
  FONT_SCALE_MIN,
  FONT_SCALE_STEP,
  FONT_SCALE_STORAGE_KEY,
  clampFontScale,
  notifyPrefsChanged,
  subscribeToPrefs,
} from "@/lib/theme";
import { syncFontScaleAction } from "@/app/actions/preferences";

/**
 * Reading-size control (A− / A+) for the story body. Adjusts the single
 * --reading-scale CSS variable that the .reading class multiplies against,
 * so one variable resizes all long-form text. Backed by localStorage via
 * useSyncExternalStore; best-effort account sync when signed in.
 */

function getStoredScale(): number {
  const stored = Number(localStorage.getItem(FONT_SCALE_STORAGE_KEY));
  return stored ? clampFontScale(stored) : 1;
}

export function FontSizeControl() {
  const scale = useSyncExternalStore(subscribeToPrefs, getStoredScale, () => 1);

  function apply(next: number) {
    const clamped = clampFontScale(next);
    localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(clamped));
    document.documentElement.style.setProperty("--reading-scale", String(clamped));
    notifyPrefsChanged();
    void syncFontScaleAction(Math.round(clamped * 100));
  }

  return (
    <div className="flex items-center gap-1" role="group" aria-label="Reading text size">
      <button
        type="button"
        onClick={() => apply(scale - FONT_SCALE_STEP)}
        disabled={scale <= FONT_SCALE_MIN}
        aria-label="Decrease text size"
        className="flex size-8 items-center justify-center rounded-full border border-rule text-xs font-semibold text-ink-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
      >
        A−
      </button>
      <button
        type="button"
        onClick={() => apply(scale + FONT_SCALE_STEP)}
        disabled={scale >= FONT_SCALE_MAX}
        aria-label="Increase text size"
        className="flex size-8 items-center justify-center rounded-full border border-rule text-sm font-semibold text-ink-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
      >
        A+
      </button>
    </div>
  );
}
