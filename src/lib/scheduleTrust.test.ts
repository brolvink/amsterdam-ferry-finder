import { describe, expect, it } from "vitest";
import { getDockDepartures } from "@/data/ferries";
import { departureHolidayCaution, holidayCaution, noMoreScheduledToday, outsideDepartureSample, outsideSampleWindow } from "./scheduleTrust";

describe("typical schedule trust", () => {
  it("has exceptions for the announced dates and relevant GVB public codes only", () => {
    expect(holidayCaution("F3", Date.parse("2026-12-25T10:00:00Z"))).toContain("Saturday");
    expect(holidayCaution("F7", Date.parse("2026-12-31T18:00:00Z"))).toContain("earlier");
    expect(holidayCaution("F4", Date.parse("2026-12-31T18:00:00Z"))).toContain("overnight");
    expect(holidayCaution("F3", Date.parse("2026-12-31T18:00:00Z"))).toBeNull();
    expect(holidayCaution("F4", Date.parse("2026-12-31T23:01:00Z"))).toContain("Day");
    expect(holidayCaution("F7", Date.parse("2027-12-31T18:00:00Z"))).toBeNull();
  });

  it("makes last-boat claims only for usable civil-day directions", () => {
    const wed = Date.parse("2026-12-16T22:07:00Z");
    const sample = { from: "2026-12-14", to: "2027-01-03" };
    const f6 = getDockDepartures("f4", "pontsteiger", { now: wed })!;
    expect(noMoreScheduledToday(f6, "F6", sample, wed)).toBe(true);
    expect(noMoreScheduledToday({ ...f6, scheduleSource: "estimated" }, "F6", sample, wed)).toBe(false);
    expect(noMoreScheduledToday(f6, "F6", undefined, wed)).toBe(false);
    expect(noMoreScheduledToday(f6, "F6", { ...sample, to: "2026-12-16" }, wed)).toBe(false);
    expect(noMoreScheduledToday({ ...f6, next: null }, "F6", sample, wed)).toBe(false);
    const christmasEve = Date.parse("2026-12-24T22:52:00Z");
    const nextIsChristmas = { ...f6, next: { ...f6.next!, timestamp: Date.parse("2026-12-24T23:15:00Z") } };
    expect(noMoreScheduledToday(nextIsChristmas, "F4", sample, christmasEve)).toBe(false);
  });

  it("does not imply confidence for a carry-in from before the sample", () => {
    const now = Date.parse("2026-12-13T23:01:00Z");
    const sample = { from: "2026-12-14", to: "2027-01-03" };
    const f3 = getDockDepartures("f1", "cs-buik", { now, count: 4 })!;
    const carryIn = f3.departures.find((departure) => departure.label === "00:06");
    expect(carryIn).toMatchObject({ dateKey: "2026-12-14", serviceDateKey: "2026-12-13" });
    expect(outsideDepartureSample(sample, carryIn!)).toBe(true);
    expect(outsideDepartureSample({ ...sample, from: "2026-12-13" }, carryIn!)).toBe(false);
  });

  it("treats a next-day leg from an exception service date as holiday service", () => {
    const carryIn = { timestamp: Date.parse("2026-12-26T23:06:00Z"), serviceDateKey: "2026-12-26" };
    expect(holidayCaution("F3", carryIn.timestamp)).toBeNull();
    expect(departureHolidayCaution("F3", carryIn)).toContain("Christmas");
    expect(departureHolidayCaution("F3", { ...carryIn, serviceDateKey: "2026-12-27" })).toBeNull();
  });

  it("checks a sample window by Amsterdam civil day, not the visitor's time zone", () => {
    const sample = { from: "2026-12-14", to: "2027-01-03" };
    expect(outsideSampleWindow(sample, Date.parse("2026-12-13T23:00:00Z"))).toBe(false);
    expect(outsideSampleWindow(sample, Date.parse("2027-01-03T22:59:59Z"))).toBe(false);
    expect(outsideSampleWindow(sample, Date.parse("2027-01-03T23:00:00Z"))).toBe(true);
    expect(outsideSampleWindow(undefined, Date.parse("2026-12-16T12:00:00Z"))).toBe(true);
  });
});
