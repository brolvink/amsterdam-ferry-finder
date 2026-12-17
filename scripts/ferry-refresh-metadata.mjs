/** Preserve the provenance of each stored line when another line refreshes. */
export function buildRefreshMetadata({ previous, routeIds, fetchedIds, window, checkedAt, source, contentChanged }) {
  const full = routeIds.every((id) => fetchedIds.has(id));
  const checkedWindow = { from: window.from, to: window.to };
  const routeChecks = Object.fromEntries(routeIds.flatMap((id) => {
    if (fetchedIds.has(id)) return [[id, { lastChecked: checkedAt, window: checkedWindow }]];
    const lastVerified = previous?.routeChecks?.[id];
    // Legacy metadata can contain a newer global timestamp from a partial check.
    // Unknown retained lines stay unverified until we see a successful line check.
    return lastVerified ? [[id, lastVerified]] : [];
  }));
  return {
    source,
    lastUpdated: contentChanged ? checkedAt : (previous?.lastUpdated ?? checkedAt),
    // A whole-board timestamp is only minted by a whole-board check.
    lastChecked: full ? checkedAt : (previous?.routeChecks ? previous.lastChecked : undefined),
    refreshCadence: "weekly",
    window: full ? checkedWindow : (previous?.routeChecks ? previous.window : undefined),
    routeChecks,
  };
}
