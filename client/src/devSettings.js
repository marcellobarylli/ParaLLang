// Round 255: the developer's settings of the road's look that this browser keeps (Settings, "Developer"). The graph's
// spacing is the server's (it moves the save over: road.spacing, POST /api/road/spacing); the Hollow's spread is
// kept here, read by the Hollow when it is built (roadView.js). The owner chose 2.5 as its default (2026-12-01).
// The owner (2026-12-05): "Trees under the sites" moves the Hollow's spread onto the graph: the road's sites are laid
// out at that spacing (the server picks each wider cell's site again) and the Hollow is built at 1x, so every trunk
// stands exactly below its site. On by default since the owner's word later that day (a new road is 2.5x on the server;
// a save at another spacing is moved over once on entering the road, roadSlice.js). Off is kept as '0'.

export const SPACINGS = Object.freeze([1, 2, 2.5]); // times 88 m: the graph's spacing (server/src/road/graph.js)
export const HOLLOW_SPREADS = Object.freeze([1, 2, 2.5]); // how much wider the Hollow lays out the map's sites
// 2026-12-05 (the owner): 2.5 for everyone. A spread kept under round 255's key ('parallang.hollowSpread') was picked
// before 2.5 was the default and is no longer read; a pick from now on is kept under this one.
const SPREAD_KEY = 'parallang.hollowSpreadPick'; // roadView.js reads the same key
export const HOLLOW_SPREAD = 2.5; // the default, the owner's choice (roadView.js has its own copy)

/** The Hollow's spread this browser keeps: 1, 2 or 2.5 (HOLLOW_SPREAD when none is kept or the storage cannot be read). */
export function hollowSpread(storage = globalThis.localStorage) {
  try {
    const value = Number(storage?.getItem(SPREAD_KEY));
    return HOLLOW_SPREADS.includes(value) ? value : HOLLOW_SPREAD;
  } catch { return HOLLOW_SPREAD; }
}

/** Keeps the Hollow's spread (anything but 1, 2 or 2.5 is the default). Answers the spread kept. */
export function setHollowSpread(value, storage = globalThis.localStorage) {
  const spread = HOLLOW_SPREADS.includes(Number(value)) ? Number(value) : HOLLOW_SPREAD;
  try { storage?.setItem(SPREAD_KEY, String(spread)); } catch { /* private mode: the Hollow keeps the default */ }
  return spread;
}

const UNDER_KEY = 'parallang.hollowUnder'; // roadView.js reads the same key

/** Whether this browser builds the Hollow's trees exactly under the graph's sites (at a spread of 1). */
export function treesUnderSites(storage = globalThis.localStorage) {
  try { return storage?.getItem(UNDER_KEY) !== '0'; } catch { return true; }
}

/** Keeps "Trees under the sites" on or off. Answers what was kept. */
export function setTreesUnderSites(on, storage = globalThis.localStorage) {
  try { storage?.setItem(UNDER_KEY, on ? '1' : '0'); } catch { return true; }
  return Boolean(on);
}
