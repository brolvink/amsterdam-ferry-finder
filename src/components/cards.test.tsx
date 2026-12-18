import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DockDepartures from "@/components/DockDepartures";
import FerrySchedule from "@/components/FerrySchedule";
import * as ferryData from "@/data/ferries";
const { ferryRoutes, ferryStations } = ferryData;

const noop = () => undefined;

describe("cards", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.spyOn(ferryData, "getScheduleMeta").mockReturnValue({
      ...ferryData.getScheduleMeta(), window: { from: "2026-12-14", to: "2027-01-03" },
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("Centraal Station lists both F3 and F4", () => {
    vi.setSystemTime(new Date("2026-12-16T10:00:00Z"));
    const station = ferryStations.find((candidate) => candidate.id === "cs");
    if (!station) throw new Error("cs missing");
    render(<DockDepartures station={station} onClose={noop} userLocation={null} isFavorite={false} onToggleFavorite={noop} />);
    expect(screen.getByRole("region", { name: /^F3 to/ })).toBeTruthy();
    expect(screen.getByRole("region", { name: /^F4 to/ })).toBeTruthy();
  });

  it("does not use a freshly checked line to give confidence for another line at the same dock", () => {
    vi.setSystemTime(new Date("2026-12-16T22:07:00Z"));
    const station = ferryStations.find(({ id }) => id === "pontsteiger")!;
    const original = ferryData.getScheduleMeta();
    const seen: Array<string | undefined> = [];
    vi.mocked(ferryData.getScheduleMeta).mockImplementation((routeId) => {
      seen.push(routeId);
      return routeId === "f4" ? { ...original, window: undefined, lastChecked: undefined } : original;
    });
    render(<DockDepartures station={station} userLocation={{lat: station.lat, lng: station.lng, accuracy: 10}} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    const retained = within(screen.getByRole("region", { name: /^F6 to/ }));
    const fresh = within(screen.getByRole("region", { name: /^F7 to/ }));
    expect(retained.queryByText("No more scheduled today.")).toBeNull();
    expect(retained.queryByLabelText(/^Walking:/)).toBeNull();
    expect(fresh.queryAllByLabelText(/^Walking:/).length).toBeGreaterThan(0);
    expect(seen).toContain("f4");
    expect(seen).toContain("f6");
  });

  it("labels the first sample date’s F3 carry-in as typical, never a confident countdown or catch verdict", () => {
    vi.setSystemTime(new Date("2026-12-13T23:01:00Z"));
    const route = ferryRoutes.find(({ code }) => code === "F3")!;
    const station = ferryStations.find(({ id }) => id === "cs")!;
    render(<FerrySchedule route={route} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    render(<DockDepartures station={station} userLocation={{lat: station.lat, lng: station.lng, accuracy: 10}} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    const direction = within(screen.getByRole("region", { name: "From Centraal Station to Buiksloterweg" }));
    const dock = within(screen.getByRole("region", { name: "F3 to Buiksloterweg" }));
    for (const perspective of [direction, dock]) {
      const row = perspective.getByText("00:06").closest("li")!;
      const copy = within(row);
      expect(copy.getByText("outside sample")).toBeTruthy();
      expect(copy.queryByText("5 min")).toBeNull();
      expect(copy.queryByLabelText(/^Walking:/)).toBeNull();
    }
  });

  it("labels a dock's longer-horizon fallback outside the line's sample", () => {
    vi.setSystemTime(new Date("2026-12-16T22:07:00Z"));
    vi.mocked(ferryData.getScheduleMeta).mockImplementation((routeId) => ({
      ...{ source: "fixture", lastUpdated: "2026-12-14T20:15:12.675Z", refreshCadence: "weekly" },
      window: { from: "2026-12-14", to: routeId === "f4" ? "2026-12-16" : "2027-01-03" },
    }));
    const station = ferryStations.find(({ id }) => id === "pontsteiger")!;
    render(<DockDepartures station={station} userLocation={null} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    const f6 = within(screen.getByRole("region", { name: /^F6 to/ }));
    expect(f6.getByText(/Next typical departure tomorrow 06:37 \(outside sample; check GVB\)/)).toBeTruthy();
    expect(f6.queryByText("No more scheduled today.")).toBeNull();
  });

  it("shows verdicts and an explicitly tentative departure when the visitor is near", () => {
    vi.setSystemTime(new Date("2026-12-16T10:00:00Z"));
    const station = ferryStations.find((candidate) => candidate.id === "buik");
    if (!station) throw new Error("buik missing");
    render(
      <DockDepartures
        station={station}
        onClose={noop}
        userLocation={{ lat: station.lat + 0.002, lng: station.lng, accuracy: 20 }}
        isFavorite={false}
        onToggleFavorite={noop}
      />,
    );
    expect(screen.getAllByLabelText(/^Walking:/).length).toBeGreaterThan(0);
    expect(screen.getByText("Earliest likely option")).toBeTruthy();
  });

  it("hides verdicts when far away", () => {
    vi.setSystemTime(new Date("2026-12-16T10:00:00Z"));
    const station = ferryStations[0];
    render(
      <DockDepartures
        station={station}
        onClose={noop}
        userLocation={{ lat: 51.9, lng: 4.4, accuracy: 20 }}
        isFavorite={false}
        onToggleFavorite={noop}
      />,
    );
    expect(screen.queryByLabelText(/^Walking:/)).toBeNull();
    expect(screen.queryByText("Earliest likely option")).toBeNull();
  });

  it("keeps F4's scheduled minutes attached to the appropriate dock", () => {
    vi.setSystemTime(new Date("2026-12-16T22:07:00Z")); // 23:07 in Amsterdam.
    const route = ferryRoutes.find((candidate) => candidate.code === "F4")!;
    render(<FerrySchedule route={route} onClose={noop} isFavorite onToggleFavorite={noop} />);
    const fromCentraal = within(screen.getByRole("region", { name: "From Centraal Station to NDSM" }));
    const fromNDSM = within(screen.getByRole("region", { name: "From NDSM to Centraal Station" }));
    expect(fromCentraal.getByText("23:15")).toBeTruthy();
    expect(fromCentraal.getByText("8 min")).toBeTruthy();
    expect(fromNDSM.getByText("23:30")).toBeTruthy();
    expect(fromNDSM.getByText("23 min")).toBeTruthy();
    const tomorrow = fromNDSM.getByText("tomorrow 00:00");
    expect(tomorrow.getAttribute("datetime")).toBe("2026-12-16T23:00:00.000Z");
    expect(screen.getByText("Typical scheduled times · not live")).toBeTruthy();
    expect(screen.getByText(/Delays and cancellations aren’t shown/)).toBeTruthy();
    expect(screen.queryByText(/Smooth Sailing|Boarding now|Running Late/)).toBeNull();
    expect(screen.getByRole("button", { name: /Remove .* as my dock/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("shows tomorrow from Pontsteiger while the opposite F6 direction still departs tonight", () => {
    vi.setSystemTime(new Date("2026-12-16T22:07:00Z"));
    const route = ferryRoutes.find((candidate) => candidate.code === "F6")!;
    render(<FerrySchedule route={route} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    const west = within(screen.getByRole("region", { name: "From Pontsteiger to Distelweg" }));
    const east = within(screen.getByRole("region", { name: "From Distelweg to Pontsteiger" }));
    expect(west.getByText("No more scheduled today.")).toBeTruthy();
    expect(west.getByText(/tomorrow 06:37/)).toBeTruthy();
    expect(east.queryByText("No more scheduled today.")).toBeNull();
    expect(east.getByText("23:15")).toBeTruthy();
    expect(east.getByText("8 min")).toBeTruthy();
  });

  it("keeps a direction-specific last-boat notice on dock panels", () => {
    vi.setSystemTime(new Date("2026-12-16T22:07:00Z"));
    const station = ferryStations.find(({ id }) => id === "pontsteiger")!;
    render(<DockDepartures station={station} userLocation={null} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    const f6 = within(screen.getByRole("region", { name: /^F6 to/ }));
    const f7 = within(screen.getByRole("region", { name: /^F7 to/ }));
    expect(f6.getByText("No more scheduled today.")).toBeTruthy();
    expect(f6.getByText(/Next typical departure tomorrow 06:37/)).toBeTruthy();
    expect(f7.queryByText("No more scheduled today.")).toBeNull();
  });

  it("does not say last boat when a timetable is unavailable", () => {
    vi.setSystemTime(new Date("2026-12-16T22:07:00Z"));
    vi.spyOn(ferryData, "getDockDepartures").mockReturnValue(null);
    const route = ferryRoutes.find(({ code }) => code === "F6")!;
    render(<FerrySchedule route={route} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    expect(screen.getAllByText(/Schedule unavailable here/)).toHaveLength(2);
    expect(screen.queryByText(/No more scheduled today|out of service/)).toBeNull();
  });

  it("does not display usual times on a GVB exception", () => {
    vi.setSystemTime(new Date("2026-12-31T19:00:00Z"));
    const route = ferryRoutes.find((candidate) => candidate.code === "F7")!;
    const { container } = render(<FerrySchedule route={route} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    expect(screen.getByText(/New Year’s Eve: this line finishes earlier/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Holiday changes/ }).getAttribute("href")).toBe("https://www.gvb.nl/en/holidays");
    expect(container.querySelectorAll("time")).toHaveLength(0);
    expect(screen.queryByText("No more scheduled today.")).toBeNull();
  });

  it("recognizes the holiday by the departure's Amsterdam date, even before midnight", () => {
    vi.setSystemTime(new Date("2026-12-24T22:52:00Z"));
    const route = ferryRoutes.find((candidate) => candidate.code === "F4")!;
    render(<FerrySchedule route={route} onClose={noop} isFavorite={false} onToggleFavorite={noop} />);
    expect(screen.getAllByText(/Holiday service: check GVB/).length).toBeGreaterThan(0);
  });
});
