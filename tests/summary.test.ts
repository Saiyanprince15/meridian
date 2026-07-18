import { describe, expect, it } from "vitest";
import { hashMaterials, validateSummary } from "@/ai/prompt";
import type { SourceMaterial } from "@/ai/types";

const materials: SourceMaterial[] = [
  { sourceId: "b", url: "https://example.com/b", title: "B" },
  { sourceId: "a", url: "https://example.com/a", title: "A", outletName: "Outlet" },
];

describe("hashMaterials", () => {
  it("is stable regardless of source order", () => {
    const reversed = [...materials].reverse();
    expect(hashMaterials(materials)).toBe(hashMaterials(reversed));
  });
  it("changes when material content changes", () => {
    const changed: SourceMaterial[] = [
      { ...materials[0]! },
      { ...materials[1]!, excerpt: "new note" },
    ];
    expect(hashMaterials(materials)).not.toBe(hashMaterials(changed));
  });
});

describe("validateSummary", () => {
  const good = Array.from({ length: 120 }, (_, i) => `word${i}`).join(" ");

  it("accepts an in-range summary and strips code fences", () => {
    expect(validateSummary("```\n" + good + "\n```")).toBe(good);
  });
  it("rejects too-short output", () => {
    expect(() => validateSummary("too short")).toThrow();
  });
  it("rejects too-long output", () => {
    const tooLong = Array.from({ length: 300 }, (_, i) => `w${i}`).join(" ");
    expect(() => validateSummary(tooLong)).toThrow();
  });
});
