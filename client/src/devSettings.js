// Round 255: the developer's settings of the road's look that this browser keeps (Settings, "Developer"). The graph's
// spacing is the server's (it moves the save over: road.spacing, POST /api/road/spacing); the Hollow's spread is
// kept here, read by the Hollow when it is built (roadView.js), until the owner has chosen between them.

export const SPACINGS = Object.freeze([1, 2, 2.5]); // times 88 m: the graph's spacing (server/src/road/graph.js)
export const HOLLOW_SPREADS = Object.freeze([1, 2, 2.5]); // how much wider the Hollow lays out the map's sites
const SPREAD_KEY = 'parallang.hollowSpread';

/** The Hollow's spread this browser keeps: 1, 2 or 2.5 (1 when none is kept or the storage cannot be read). */
export function hollowSpread(storage = globalThis.localStorage) {
  try {
    const value = Number(storage?.getItem(SPREAD_KEY));
    return HOLLOW_SPREADS.includes(value) ? value : 1;
  } catch { return 1; }
}

/** Keeps the Hollow's spread (1 forgets it). Answers the spread kept. */
export function setHollowSpread(value, storage = globalThis.localStorage) {
  const spread = HOLLOW_SPREADS.includes(Number(value)) ? Number(value) : 1;
  try {
    if (spread === 1) storage?.removeItem(SPREAD_KEY);
    else storage?.setItem(SPREAD_KEY, String(spread));
  } catch { /* private mode: the Hollow keeps 1 */ }
  return spread;
}
