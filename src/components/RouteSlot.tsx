import { getStationForDock, type FerryRoute } from "@/data/ferries";

interface RouteSlotProps {
  route: FerryRoute;
  onSelect: (route: FerryRoute) => void;
}

export default function RouteSlot({ route, onSelect }: RouteSlotProps) {
  const [a, b] = route.docks.map((dock) => getStationForDock(dock.id)?.name ?? dock.name);
  return (
    <button
      type="button"
      id={`departures-${route.id}`}
      onClick={() => onSelect(route)}
      className="grid min-h-11 w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-amber-100/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200"
    >
      <span className="rounded-md border bg-black/20 text-center font-display text-sm font-bold" style={{ borderColor: route.color }}>{route.code}</span>
      <span className="text-[13px] leading-snug font-semibold">{a} <span aria-hidden="true">↔</span><span className="sr-only"> and </span> {b}</span>
      <span aria-hidden="true" className="text-amber-100/70">›</span>
    </button>
  );
}
