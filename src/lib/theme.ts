import type { ThemeName } from "@/types";

export const THEME_STORAGE_KEY = "meridian-theme";
export const FONT_SCALE_STORAGE_KEY = "meridian-font-scale";

export const THEME_SEQUENCE: ThemeName[] = ["light", "dark", "newspaper"];

export const THEME_LABELS: Record<ThemeName, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
  newspaper: "Newspaper",
};

/** Resolve "system" to a concrete theme using the OS preference. */
export function resolveTheme(theme: ThemeName): "light" | "dark" | "newspaper" {
  if (theme !== "system") return theme;
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export const FONT_SCALE_MIN = 0.85;
export const FONT_SCALE_MAX = 1.4;
export const FONT_SCALE_STEP = 0.05;

export function clampFontScale(scale: number): number {
  return Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, Math.round(scale * 100) / 100));
}

/**
 * Client-side preference change channel so components can use
 * useSyncExternalStore over localStorage-backed preferences.
 */
export const PREFS_EVENT = "meridian-prefs-change";

export function subscribeToPrefs(callback: () => void): () => void {
  window.addEventListener(PREFS_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(PREFS_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function notifyPrefsChanged(): void {
  window.dispatchEvent(new Event(PREFS_EVENT));
}
