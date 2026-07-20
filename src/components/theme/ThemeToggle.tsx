"use client";

import { useSyncExternalStore } from "react";
import type { ThemeName } from "@/types";
import {
  THEME_LABELS,
  THEME_SEQUENCE,
  THEME_STORAGE_KEY,
  notifyPrefsChanged,
  resolveTheme,
  subscribeToPrefs,
} from "@/lib/theme";
import { syncThemeAction } from "@/app/actions/preferences";

/**
 * Cycles Light → Dark → Newspaper. The stored preference lives in
 * localStorage (read via useSyncExternalStore so server render and hydration
 * stay consistent); the pre-paint ThemeScript applies it on the next load,
 * and signed-in readers get a best-effort account sync on top.
 */

function getStoredTheme(): ThemeName {
  return (localStorage.getItem(THEME_STORAGE_KEY) as ThemeName | null) ?? "newspaper";
}

export function ThemeToggle() {
  const stored = useSyncExternalStore(subscribeToPrefs, getStoredTheme, () => "newspaper" as const);
  const current = stored === "system" ? resolveTheme("system") : stored;

  const index = THEME_SEQUENCE.indexOf(current);
  const nextTheme = THEME_SEQUENCE[(index + 1) % THEME_SEQUENCE.length] ?? "light";

  function apply(next: ThemeName) {
    localStorage.setItem(THEME_STORAGE_KEY, next);
    document.documentElement.dataset.theme = resolveTheme(next);
    notifyPrefsChanged();
    void syncThemeAction(next.toUpperCase() as "LIGHT" | "DARK" | "NEWSPAPER" | "SYSTEM");
  }

  return (
    <button
      type="button"
      onClick={() => apply(nextTheme)}
      className="rounded-full border border-rule px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:border-accent hover:text-accent"
      aria-label={`Theme: ${THEME_LABELS[current]}. Switch to ${THEME_LABELS[nextTheme]}.`}
      title={`Theme: ${THEME_LABELS[current]}`}
    >
      {THEME_LABELS[current]}
    </button>
  );
}
