import assert from "node:assert/strict";
import test from "node:test";
import { buildRefreshMetadata } from "./ferry-refresh-metadata.mjs";

const routeIds = ["f1", "f2"];
const oldWindow = { from: "2026-12-14", to: "2027-01-03" };
const window = { from: "2026-12-28", to: "2027-01-17", journeyProbe: "unused" };
const older = "2026-12-14T20:15:12.675Z";
const checkedAt = "2026-12-28T04:05:00.000Z";
const oldStamp = { lastChecked: older, window: oldWindow };

const next = (previous, ids) => buildRefreshMetadata({
  previous, routeIds, fetchedIds: new Set(ids), window, checkedAt,
  source: "GVB", contentChanged: false,
});

test("partial legacy migration doesn't attach an ambiguous timestamp to a retained line", () => {
  const result = next({ lastChecked: older, lastUpdated: older, window: oldWindow }, ["f1"]);
  assert.deepEqual(Object.keys(result.routeChecks), ["f1"]);
  assert.equal(result.routeChecks.f2, undefined);
  assert.equal(result.lastChecked, undefined);
  assert.equal(result.window, undefined);
  assert.equal(result.lastUpdated, older);
});

test("partial refresh retains only independently verified provenance", () => {
  const result = next({ lastChecked: older, window: oldWindow, routeChecks: { f1: oldStamp, f2: oldStamp } }, ["f1"]);
  assert.equal(result.lastChecked, older);
  assert.deepEqual(result.window, oldWindow);
  assert.deepEqual(result.routeChecks.f1, { lastChecked: checkedAt, window: { from: window.from, to: window.to } });
  assert.deepEqual(result.routeChecks.f2, oldStamp);
});

test("complete refresh advances all verified windows and the board check", () => {
  const result = next({ routeChecks: { f2: oldStamp } }, routeIds);
  assert.equal(result.lastChecked, checkedAt);
  assert.deepEqual(result.window, { from: window.from, to: window.to });
  for (const id of routeIds) assert.deepEqual(result.routeChecks[id], { lastChecked: checkedAt, window: result.window });
});
