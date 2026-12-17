import { AMSTERDAM_TIME_ZONE, getScheduleMeta } from "@/data/ferries";
import { GVB_HOLIDAYS_URL, GVB_TIMETABLE_URL, outsideSampleWindow } from "@/lib/scheduleTrust";

const dateFormatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: AMSTERDAM_TIME_ZONE });

function dateLabel(key: string) {
  // Date-only sample bounds represent Amsterdam civil days, not local browser time.
  return dateFormatter.format(new Date(`${key}T12:00:00Z`));
}

export default function ScheduleNotice({
  now, routeId, estimated = false, offline = false, caution = null,
}: { now: number; routeId?: string; estimated?: boolean; offline?: boolean; caution?: string | null }) {
  const meta = getScheduleMeta(routeId);
  const checked = Date.parse(meta.lastChecked ?? "");
  return (
    <div className="rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1.5 text-xs leading-snug text-card-foreground">
      <p className="font-bold">{offline ? "Saved service status" : estimated ? "Estimated times" : "Typical scheduled times"} · not live</p>
      {caution ? <p className="mt-1 font-semibold">{caution} Usual times are hidden.</p> : (
        <p className="mt-1 text-muted-foreground">
          {routeId && outsideSampleWindow(meta.window, now)
            ? "No verified sample for this route today. Check GVB before you leave."
            : "Delays and cancellations aren’t shown. Check GVB before the last boat."}
        </p>
      )}
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <a className="underline underline-offset-2" href={GVB_TIMETABLE_URL} target="_blank" rel="noopener noreferrer">GVB timetable ↗</a>
        <a className="underline underline-offset-2" href={GVB_HOLIDAYS_URL} target="_blank" rel="noopener noreferrer">Holiday changes ↗</a>
        {routeId && Number.isFinite(checked) && checked > 0 ? (
          <span className="text-muted-foreground">Route sample checked {dateFormatter.format(checked)}</span>
        ) : routeId && meta.window ? (
          <span className="text-muted-foreground">Sample dates {dateLabel(meta.window.from)}–{dateLabel(meta.window.to)}</span>
        ) : null}
      </p>
    </div>
  );
}
