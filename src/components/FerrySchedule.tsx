import { useEffect, useRef } from "react";
import {
  getDockDepartures,
  getScheduleMeta,
  getStationForDock,
  type FerryRoute,
} from "@/data/ferries";
import CardActions from "@/components/CardActions";
import ScheduleNotice from "@/components/ScheduleNotice";
import { useNow } from "@/hooks/useNow";
import { describeSailingTime, formatCountdown } from "@/lib/countdown";
import { holidayCaution, outsideSampleWindow } from "@/lib/scheduleTrust";
import { buildShareUrl } from "@/lib/selection";

interface FerryScheduleProps {
  route: FerryRoute;
  onClose: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

export default function FerrySchedule({ route, onClose, isFavorite, onToggleFavorite }: FerryScheduleProps) {
  const now = useNow(10_000);
  const title = useRef<HTMLHeadingElement>(null);
  const { window: sampleWindow } = getScheduleMeta();
  const caution = holidayCaution(route.code, now);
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
        <ScheduleNotice now={now} estimated={route.scheduleSource === "estimated"} caution={caution} />
        {route.docks.map((dock, index) => {
          const other = route.docks[index === 0 ? 1 : 0];
          const origin = getStationForDock(dock.id)?.name ?? dock.name;
          const destination = getStationForDock(other.id)?.name ?? other.name;
          const times = getDockDepartures(route.id, dock.id, { now, count: 2, horizonMinutes: 9 * 24 * 60 })?.departures ?? [];
          return (
            <section key={dock.id} aria-label={`From ${origin} to ${destination}`} className="rounded-xl border border-border/70 bg-muted/25 px-2.5 py-2">
              <h3 className="text-sm font-bold text-card-foreground leading-snug">
                From {origin} <span aria-hidden="true">→</span><span className="sr-only"> to </span> {destination}
              </h3>
              {caution ? <p className="mt-1 text-xs text-muted-foreground">Check GVB for this direction.</p> : times.length ? (
                <ul className="mt-1 text-xs text-card-foreground space-y-1">
                  {times.map((departure, i) => {
                    const exception = holidayCaution(route.code, departure.timestamp);
                    const outside = outsideSampleWindow(sampleWindow, departure.timestamp);
                    return (
                      <li key={departure.timestamp} className="flex items-baseline flex-wrap gap-x-2">
                        <span className="font-semibold">{i === 0 ? "Next" : "Then"}</span>
                        {exception ? <span>Holiday service: check GVB.</span> : <>
                          <time dateTime={new Date(departure.timestamp).toISOString()} className="tabular-nums font-bold">{describeSailingTime(departure)}</time>
                          {outside ? <span className="text-muted-foreground">outside sample</span> : departure.dayOffset === 0 && (
                            <span className="text-muted-foreground">{departure.minutesUntil > 0 ? formatCountdown(departure.minutesUntil) : "scheduled now"}</span>
                          )}
                        </>}
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="mt-1 text-xs text-muted-foreground">No upcoming times in this timetable.</p>}
            </section>
          );
        })}
        <p className="text-xs text-muted-foreground">Amsterdam time · about {route.duration} min crossing</p>
      </div>
    </section>
  );
}
