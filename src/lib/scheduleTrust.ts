import type { DockDeparturesResult, FerryDeparture } from "@/data/ferries";
import { amsterdamDateKey } from "@/data/timetable";

export const GVB_TIMETABLE_URL = "https://www.gvb.nl/en/travel-information/stops-and-timetable";
export const GVB_HOLIDAYS_URL = "https://www.gvb.nl/en/holidays";

const earlyFinish = new Set(["F1", "F2", "F6", "F7"]);

// Official GVB festive-season notice for 2026–27. Do not copy ordinary
// weekday times into an exception or infer a last sailing from this notice.
export function holidayCaution(routeCode: string, timestamp: number): string | null {
  return holidayCautionOnDate(routeCode, amsterdamDateKey(timestamp));
}

function holidayCautionOnDate(routeCode: string, date: string): string | null {
  if (date === "2026-12-25" || date === "2026-12-26") {
    return "Christmas timetable: GVB uses Saturday times.";
  }
  if (date === "2026-12-31") {
    if (earlyFinish.has(routeCode)) return "New Year’s Eve: this line finishes earlier.";
    if (routeCode === "F4") return "New Year’s Eve: F4 has a special overnight timetable.";
  }
  // NYE changes can run into the next calendar date. GVB's notice
  // is not a full morning timetable for every route.
  if (date === "2027-01-01") return "New Year’s Day: check the holiday timetable.";
  return null;
}

type DateWindow = { from: string; to: string } | undefined;

function outsideSampleDay(window: DateWindow, day: string): boolean {
  return !window || day < window.from || day > window.to;
}

export function outsideSampleWindow(window: DateWindow, timestamp: number): boolean {
  return outsideSampleDay(window, amsterdamDateKey(timestamp));
}

// A leg after midnight may have been stored under the previous service date.
// Both dates must be sampled and free of known exceptions before implying confidence.
type DepartureDates = Pick<FerryDeparture, "timestamp" | "serviceDateKey">;

export function outsideDepartureSample(window: DateWindow, departure: DepartureDates): boolean {
  return outsideSampleWindow(window, departure.timestamp) || outsideSampleDay(window, departure.serviceDateKey);
}

export function departureHolidayCaution(routeCode: string, departure: DepartureDates): string | null {
  return holidayCaution(routeCode, departure.timestamp) ?? holidayCautionOnDate(routeCode, departure.serviceDateKey);
}


// Only make a last-boat claim when the ordinary schedule is applicable. The
// underlying lookup compares civil dates in Amsterdam, including sailings
// after midnight that belong to yesterday's service day.
export function noMoreScheduledToday(
  result: DockDeparturesResult | null,
  routeCode: string,
  window: DateWindow,
  now: number,
): boolean {
  const next = result?.next;
  return Boolean(result?.scheduleSource === "timetable" && !result.hasMoreToday
    && next && next.dayOffset > 0
    && !outsideSampleWindow(window, now) && !outsideDepartureSample(window, next)
    && !holidayCaution(routeCode, now) && !departureHolidayCaution(routeCode, next));
}
