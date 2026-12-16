import { describe, expect, it } from "vitest";
import { holidayCaution, outsideSampleWindow } from "./scheduleTrust";

describe("typical schedule trust", () => {
  it("has exceptions for the announced dates and relevant GVB public codes only", () => {
    expect(holidayCaution("F3", Date.parse("2026-12-25T10:00:00Z"))).toContain("Saturday");
    expect(holidayCaution("F7", Date.parse("2026-12-31T18:00:00Z"))).toContain("earlier");
    expect(holidayCaution("F4", Date.parse("2026-12-31T18:00:00Z"))).toContain("overnight");
    expect(holidayCaution("F3", Date.parse("2026-12-31T18:00:00Z"))).toBeNull();
    expect(holidayCaution("F4", Date.parse("2026-12-31T23:01:00Z"))).toContain("Day");
    expect(holidayCaution("F7", Date.parse("2027-12-31T18:00:00Z"))).toBeNull();
  });

  it("checks a sample window by Amsterdam civil day, not the visitor's time zone", () => {
    const sample = { from: "2026-12-14", to: "2027-01-03" };
    expect(outsideSampleWindow(sample, Date.parse("2026-12-13T23:00:00Z"))).toBe(false);
    expect(outsideSampleWindow(sample, Date.parse("2027-01-03T22:59:59Z"))).toBe(false);
    expect(outsideSampleWindow(sample, Date.parse("2027-01-03T23:00:00Z"))).toBe(true);
    expect(outsideSampleWindow(undefined, Date.parse("2026-12-16T12:00:00Z"))).toBe(true);
  });
});
