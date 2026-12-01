// Round 255: the developer's settings of the road's look that this browser keeps (Settings, "Developer"). The graph's
// spacing is the server's (it moves the save over: road.spacing, POST /api/road/spacing); the Hollow's spread is
// kept here, read by the Hollow when it is built (roadView.js). The owner chose 2.5 as its default (2026-12-01).

export const SPACINGS = Object.freeze([1, 2, 2.5]); // times 88 m: the graph's spacing (server/src/road/graph.js)
export const HOLLOW_SPREADS = Object.freeze([1, 2, 2.5]); // how much wider the Hollow lays out the map's sites
const SPREAD_KEY = 'parallang.hollowSpread'; // roadView.js reads the same key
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
