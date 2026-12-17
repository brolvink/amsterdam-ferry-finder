import { useEffect, useRef } from "react";
import {
  getDockDepartures,
  getScheduleMeta,
  getStationForDock,
  type FerryRoute,
  type FerryDeparture,
} from "@/data/ferries";
import CardActions from "@/components/CardActions";
import ScheduleNotice from "@/components/ScheduleNotice";
import { useNow } from "@/hooks/useNow";
import { describeSailingTime, formatCountdown } from "@/lib/countdown";
import { departureHolidayCaution, holidayCaution, noMoreScheduledToday, outsideDepartureSample } from "@/lib/scheduleTrust";
import { buildShareUrl } from "@/lib/selection";

interface FerryScheduleProps {
  route: FerryRoute;
  onClose: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

function SailingRows({
  times, route, sampleWindow, later = false,
}: {
  times: FerryDeparture[]; route: FerryRoute; sampleWindow: ReturnType<typeof getScheduleMeta>["window"]; later?: boolean;
}) {
  return (
    <ul className="mt-1 text-xs text-card-foreground space-y-1">
      {times.map((departure, i) => {
        const exception = departureHolidayCaution(route.code, departure);
        const outside = outsideDepartureSample(sampleWindow, departure);
        return (
          <li key={departure.timestamp} className="flex items-baseline flex-wrap gap-x-2">
            {!later && <span className="font-semibold">{i === 0 ? "Next" : "Then"}</span>}
            {exception ? <span>Holiday service: check GVB.</span> : <>
              <time dateTime={new Date(departure.timestamp).toISOString()} className="tabular-nums font-bold">{describeSailingTime(departure)}</time>
              {outside ? <span className="text-muted-foreground">outside sample</span> : route.scheduleSource === "timetable" && departure.dayOffset === 0 && (
                <span className="text-muted-foreground">{departure.minutesUntil > 0 ? formatCountdown(departure.minutesUntil) : "scheduled now"}</span>
              )}
            </>}
          </li>
        );
      })}
    </ul>
  );
}

export default function FerrySchedule({ route, onClose, isFavorite, onToggleFavorite }: FerryScheduleProps) {
  const now = useNow(10_000);
  const title = useRef<HTMLHeadingElement>(null);
  const { window: sampleWindow } = getScheduleMeta(route.id);
  const offline = route.status === "offline";
  const caution = offline ? null : holidayCaution(route.code, now);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);

  return (
    <section aria-labelledby="ferry-detail-title" className="wood-panel-dark-card max-h-[78dvh] overflow-y-auto animate-bounce-in backdrop-blur-[1px]">
      <div
        className="px-3 py-2 flex items-center justify-between gap-2 border-b border-border/80"
        style={{ background: `linear-gradient(180deg, ${route.color}2b 0%, ${route.color}18 100%)` }}
      >
        <h2 id="ferry-detail-title" ref={title} tabIndex={-1} className="min-w-0 font-display font-bold text-base text-card-foreground">
          {route.code} departures
        </h2>
        <CardActions
          label={`Ferry ${route.code}`}
          isFavorite={isFavorite}
          onToggleFavorite={onToggleFavorite}
          shareUrl={buildShareUrl({ kind: "route", id: route.id }, window.location)}
          onClose={onClose}
        />
      </div>
      <div className="p-3 space-y-2.5">
        <ScheduleNotice now={now} routeId={route.id} estimated={route.scheduleSource === "estimated"} offline={offline} caution={caution} />
        {route.docks.map((dock, index) => {
          const other = route.docks[index === 0 ? 1 : 0];
          const origin = getStationForDock(dock.id)?.name ?? dock.name;
          const destination = getStationForDock(other.id)?.name ?? other.name;
          const result = getDockDepartures(route.id, dock.id, { now, count: 4, horizonMinutes: 9 * 24 * 60 });
          const times = result?.departures ?? [];
          const noMoreToday = !offline && noMoreScheduledToday(result, route.code, sampleWindow, now);
          return (
            <section key={dock.id} aria-label={`From ${origin} to ${destination}`} className="rounded-xl border border-border/70 bg-muted/25 px-2.5 py-2">
              <h3 className="text-sm font-bold text-card-foreground leading-snug">
                From {origin} <span aria-hidden="true">→</span><span className="sr-only"> to </span> {destination}
              </h3>
              {noMoreToday && <p className="mt-1 text-xs font-semibold">No more scheduled today.</p>}
              {offline ? <p className="mt-1 text-xs">Saved timetable marks this route out of service. Check GVB.</p>
                : caution ? <p className="mt-1 text-xs text-muted-foreground">Check GVB for this direction.</p> : times.length ? (
                  <>
                    <SailingRows times={times.slice(0, 2)} route={route} sampleWindow={sampleWindow} />
                    {times.length > 2 && (
                      <details className="mt-1">
                        <summary className="min-h-8 content-center cursor-pointer text-xs underline underline-offset-2">Later sailings</summary>
                        <SailingRows times={times.slice(2)} route={route} sampleWindow={sampleWindow} later />
                      </details>
                    )}
                  </>
                ) : <p className="mt-1 text-xs text-muted-foreground">Schedule unavailable here. Check GVB.</p>}
            </section>
          );
        })}
        <p className="text-xs text-muted-foreground">Amsterdam time · about {route.duration} min crossing</p>
      </div>
    </section>
  );
}
