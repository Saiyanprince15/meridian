import { describe, expect, it } from "vitest";
import { slugify } from "@/lib/slug";
import { normalizeQuery } from "@/lib/text";
import { normalizeSearchTerm } from "@/lib/text";
import { buildFilterHref } from "@/lib/filters";
import { clampFontScale } from "@/lib/theme";

describe("slugify", () => {
  it("lowercases, strips punctuation, and hyphenates", () => {
    expect(slugify("Breaking: Boeing's 777X Delayed!")).toBe("breaking-boeing-s-777x-delayed");
  });
  it("strips diacritics", () => {
    expect(slugify("Jamshedpur & Zürich")).toBe("jamshedpur-zurich");
  });
  it("trims leading/trailing separators", () => {
    expect(slugify("  --Hello--  ")).toBe("hello");
  });
});

describe("normalizeQuery", () => {
  it("collapses whitespace and caps length", () => {
    expect(normalizeQuery("  hello   world  ")).toBe("hello world");
    expect(normalizeQuery("x".repeat(200)).length).toBe(120);
  });
});

describe("normalizeSearchTerm", () => {
  it("lowercases and trims", () => {
    expect(normalizeSearchTerm("  Federal RESERVE ")).toBe("federal reserve");
  });
});

describe("buildFilterHref", () => {
  it("omits defaults so trending-global is '/'", () => {
    expect(buildFilterHref({ location: "global", newsType: "trending" })).toBe("/");
  });
  it("encodes a category filter", () => {
    expect(buildFilterHref({ location: "global", newsType: "technology" })).toBe(
      "/?type=technology",
    );
  });
  it("encodes both when set", () => {
    expect(buildFilterHref({ location: "india", newsType: "business" })).toBe(
      "/?type=business&location=india",
    );
  });
});

describe("clampFontScale", () => {
  it("clamps below and above the allowed range", () => {
    expect(clampFontScale(0.5)).toBe(0.85);
    expect(clampFontScale(2)).toBe(1.4);
    expect(clampFontScale(1.1)).toBe(1.1);
  });
});
