import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DockDepartures from "@/components/DockDepartures";
import FerrySchedule from "@/components/FerrySchedule";
import { ferryRoutes, ferryStations, getDockDepartures, getRouteServiceStatus } from "@/data/ferries";

vi.mock("@/data/ferryScheduleData", async (importOriginal) => {
  const { default: schedule } = await importOriginal<typeof import("@/data/ferryScheduleData")>();
  return {
    default: {
      ...schedule,
      meta: {
        ...schedule.meta,
        window: { from: "2026-12-14", to: "2027-01-03" },
        // The fixed test date must also be in the per-route sample, since
        // live refreshes advance those windows independently.
        routeChecks: Object.fromEntries(Object.keys(schedule.meta.routeChecks ?? {}).map((id) => [
          id, { lastChecked: "2026-12-14T10:00:00Z", window: { from: "2026-12-14", to: "2027-01-03" } },
        ])),
      },
      routes: schedule.routes.map((row) => row.id === "f1" ? { ...row, status: "offline" }
        : row.id === "f4" ? { ...row, timetable: undefined } : row),
    },
  };
});

const noop = () => undefined;
const now = Date.parse("2026-12-16T10:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.setSystemTime(now);
});
afterEach(() => vi.useRealTimers());

describe("availability and estimated times", () => {
  it("an explicit closure suppresses both real schedule rows and next status", () => {
    const route = ferryRoutes.find(({ code }) => code === "F3")!;
    for (const dock of route.docks) {
      expect(getDockDepartures(route.id, dock.id, { now })).toMatchObject({
        departures: [], next: null, hasMoreToday: false, scheduleSource: "timetable",
      });
    }
    expect(getRouteServiceStatus(route.id, now)).toMatchObject({ inService: false, status: "offline", next: null });
    const { container } = render(<FerrySchedule route={route} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    expect(screen.getAllByText(/Saved timetable marks this route out of service/)).toHaveLength(2);
    expect(container.querySelectorAll("time")).toHaveLength(0);
    expect(screen.queryByText(/No more scheduled today|Schedule unavailable here/)).toBeNull();
  });

  it("an explicit closure is shown as such on the dock card", () => {
    const station = ferryStations.find(({ id }) => id === "buik")!;
    render(<DockDepartures station={station} userLocation={null} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    const f3 = screen.getByRole("region", { name: /^F3 to/ });
    expect(within(f3).getByText(/Saved timetable marks this route out of service/)).toBeVisible();
    expect(f3.querySelector("time")).toBeNull();
  });

  it("frequency-only rows have no walking/cycling catch claims even at the dock", () => {
    const station = ferryStations.find(({ id }) => id === "pontsteiger")!;
    render(<DockDepartures station={station} onClose={noop} isFavorite={false} onToggleFavorite={noop}
      userLocation={{ lat: station.lat, lng: station.lng, accuracy: 10 }} />);
    const f6 = screen.getByRole("region", { name: /^F6 to/ });
    expect(within(f6).getByText(/Estimated times, based on the usual rhythm/)).toBeVisible();
    expect(f6.querySelectorAll("time").length).toBeGreaterThan(0);
    expect(within(f6).queryByText(/Earliest likely option|No more scheduled today|scheduled now/)).toBeNull();
    expect(within(f6).queryByLabelText(/^Walking|^Cycling/)).toBeNull();
    expect(f6.querySelector("[data-catch]")).toBeNull();
    const f7 = within(screen.getByRole("region", { name: /^F7 to/ }));
    expect(f7.getByText("Earliest likely option")).toBeVisible();
  });
});
