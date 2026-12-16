import { amsterdamDateKey } from "@/data/timetable";

export const GVB_TIMETABLE_URL = "https://www.gvb.nl/en/travel-information/stops-and-timetable";
export const GVB_HOLIDAYS_URL = "https://www.gvb.nl/en/holidays";

const earlyFinish = new Set(["F1", "F2", "F6", "F7"]);

// Official GVB festive-season notice for 2026–27. Do not copy ordinary
// weekday times into an exception or infer a last sailing from this notice.
export function holidayCaution(routeCode: string, timestamp: number): string | null {
  const date = amsterdamDateKey(timestamp);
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

export function outsideSampleWindow(window: DateWindow, timestamp: number): boolean {
  if (!window) return true;
  const day = amsterdamDateKey(timestamp);
  return day < window.from || day > window.to;
}
