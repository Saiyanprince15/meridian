import { describe, expect, it } from "vitest";
import { rankTrending, trendingScore, type Rankable } from "@/services/stories";

const now = new Date("2026-07-18T12:00:00Z");

function story(overrides: Partial<Rankable>): Rankable {
  return { isBreaking: false, viewCount: 0, publishedAt: now, ...overrides };
}

describe("trendingScore", () => {
  it("ranks breaking news above equivalent non-breaking", () => {
    const breaking = trendingScore(story({ isBreaking: true }), now);
    const normal = trendingScore(story({ isBreaking: false }), now);
    expect(breaking).toBeGreaterThan(normal);
  });

  it("decays with age", () => {
    const fresh = trendingScore(story({ publishedAt: now }), now);
    const old = trendingScore(
      story({ publishedAt: new Date("2026-07-15T12:00:00Z") }),
      now,
    );
    expect(fresh).toBeGreaterThan(old);
  });

  it("treats views logarithmically (no linear domination)", () => {
    const modest = trendingScore(story({ viewCount: 100 }), now);
    const viral = trendingScore(story({ viewCount: 100_000 }), now);
    expect(viral).toBeGreaterThan(modest);
    // 1000x the views must not yield anywhere near 1000x the score.
    expect(viral).toBeLessThan(modest * 3);
  });

  it("handles a null publishedAt without throwing", () => {
    expect(() => trendingScore(story({ publishedAt: null }), now)).not.toThrow();
  });
});

describe("rankTrending", () => {
  it("orders a mixed set by score and is pure (no mutation)", () => {
    const input: Rankable[] = [
      story({ viewCount: 5 }),
      story({ isBreaking: true }),
      story({ publishedAt: new Date("2026-07-10T12:00:00Z") }),
    ];
    const snapshot = [...input];
    const ranked = rankTrending(input, now);
    expect(ranked[0]?.isBreaking).toBe(true);
    expect(input).toEqual(snapshot);
  });
});
