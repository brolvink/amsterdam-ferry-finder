import { AMSTERDAM_TIME_ZONE, getScheduleMeta } from "@/data/ferries";
import { GVB_HOLIDAYS_URL, GVB_TIMETABLE_URL, outsideSampleWindow } from "@/lib/scheduleTrust";

const dateFormatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: AMSTERDAM_TIME_ZONE });

export default function ScheduleNotice({
  now, estimated = false, offline = false, caution = null,
}: { now: number; estimated?: boolean; offline?: boolean; caution?: string | null }) {
  const meta = getScheduleMeta();
  const checked = Date.parse(meta.lastChecked);
  return (
    <div className="rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1.5 text-xs leading-snug text-card-foreground">
      <p className="font-bold">{offline ? "Saved service status" : estimated ? "Estimated times" : "Typical scheduled times"} · not live</p>
      {caution ? <p className="mt-1 font-semibold">{caution} Usual times are hidden.</p> : (
        <p className="mt-1 text-muted-foreground">
          {outsideSampleWindow(meta.window, now)
            ? "Today is outside the sampled dates. Check GVB before you leave."
            : "Delays and cancellations aren’t shown. Check GVB before the last boat."}
        </p>
      )}
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <a className="underline underline-offset-2" href={GVB_TIMETABLE_URL} target="_blank" rel="noopener noreferrer">GVB timetable ↗</a>
        <a className="underline underline-offset-2" href={GVB_HOLIDAYS_URL} target="_blank" rel="noopener noreferrer">Holiday changes ↗</a>
        {Number.isFinite(checked) && checked > 0 && <span className="text-muted-foreground">Sample checked {dateFormatter.format(checked)}</span>}
      </p>
    </div>
  );
}
