# Amsterdam Ferry Finder

A playful map that tells you when the next ferry leaves in Amsterdam.

Live: https://ferry.bramrolvink.nl

![Amsterdam Ferry Finder screenshot](public/ferry-screenshot.png)

## Stack

- React + TypeScript + Vite
- Tailwind CSS + shadcn/ui
- Leaflet (map)

## Run locally

```sh
npm install
npm run dev
```

## Production build

```sh
npm run build
npm run preview
```

## Ferry schedule updates

Schedule data lives in `src/data/ferryScheduleData.ts` (generated; about 26 KB). It holds GVB's real departure times for every route, from both docks, per weekday. Times are minutes since the service day's midnight in Amsterdam time. Values of 1440 or more are after-midnight sailings that belong to the previous service day. Identical days are stored once. `src/data/ferries.ts` reads it and does all time logic in Europe/Amsterdam, whatever the visitor's timezone.

Each confidence check uses Amsterdam time and includes both the sailing’s civil date and its source service date, which can differ just after midnight.

To refresh from GVB:

```sh
npx playwright install chromium   # once
npm run update:ferry-schedules
```

If the Playwright-managed browser can't be installed, point the updater at any Chromium binary with `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chrome`.

The updater opens `https://gvb.nl/en/travel-information/stops-and-timetable` in headless Chromium and calls GVB's timetable APIs from that page. It fetches a three-week window and, for each weekday, keeps the pattern that occurs most often, so one holiday in the window doesn't replace a normal day. The data is a typical pattern, not a calendar of exact sailings; selected official holiday notices suppress regular times instead of predicting replacements.

- Requests are retried. After a 403, the updater reloads the page before retrying.
- If a route fails or returns implausible data, that route keeps its existing data and any independently verified check date and window. A retained line without that provenance is not treated as verified.
- If every route fails, the script writes nothing and exits non-zero.
- `meta.lastChecked` is updated only when every line refreshes. `meta.lastUpdated` changes only when the timetable content changes.

GitHub Actions workflow: `.github/workflows/ferry-schedule-refresh.yml` (Mondays 04:00 UTC, plus manual dispatch). A successful line advances its own `routeChecks` entry, so the run commits. The board-wide `lastChecked` and common window advance only if every line succeeds. These commits keep the schedule active while at least one line continues to refresh. If it was disabled anyway, re-enable it under Actions → Refresh Ferry Schedule.

## Docker

This repo includes a production-ready `Dockerfile` + `nginx.conf` for serving the built SPA.

To use a custom map in Coolify, set `VITE_TILE_URL_DAY` and `VITE_TILE_ATTRIBUTION` as build-time environment variables. Optionally set `VITE_TILE_URL_NIGHT` for a separate night map. Vite embeds these values in the public browser bundle, so restrict any provider key to the site's domain. With no custom URL, the app uses OpenStreetMap; it also falls back to OpenStreetMap if a custom tile request fails. Rebuild and redeploy after changing these variables.
