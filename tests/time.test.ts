import { describe, expect, it } from "vitest";
import { timeAgo } from "@/lib/time";

const now = new Date("2026-07-18T12:00:00Z");

describe("timeAgo", () => {
  it("reports minutes for recent times", () => {
    expect(timeAgo(new Date("2026-07-18T11:30:00Z"), now)).toContain("30 minutes");
  });
  it("reports hours", () => {
    expect(timeAgo(new Date("2026-07-18T09:00:00Z"), now)).toContain("3 hours");
  });
  it("reports days", () => {
    expect(timeAgo(new Date("2026-07-16T12:00:00Z"), now)).toContain("2 days");
  });
  it("accepts ISO strings", () => {
    expect(timeAgo("2026-07-18T11:00:00Z", now)).toContain("1 hour");
  });
});
