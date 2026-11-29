// Round 239: a great mushroom of a fairy ring as the map draws it (docs/lore-book.md, "What grows in the void"): its
// foot at (0, 0), standing up the picture. The map's trees are ROAD_MAP.treePixels pixels tall and a mushroom is five
// times the tallest tree, so on the map it is five times a tree's pixels. The same shapes are drawn in the map's SVG
// (components/Road.jsx) and on the world event's canvas (components/PullEvent.jsx, as Path2D).
import { ROAD_MAP } from './roadMap.js';

/** How tall a mushroom stands on the map, in the picture's pixels. */
export const MUSHROOM_PIXELS = 5 * ROAD_MAP.treePixels;

const f = (value) => Number(value.toFixed(3));

/** The mushroom `h` units tall: { stem, cap, gills }, each an SVG path. */
export function mushroomPaths(h) {
  const [foot, neck, top, rim, cap] = [0.085 * h, 0.06 * h, -0.8 * h, -0.72 * h, 0.38 * h];
  return {
    stem: `M${f(-foot)},0 L${f(-neck)},${f(top)} L${f(neck)},${f(top)} L${f(foot)},0 Z`,
    cap: `M${f(-cap)},${f(rim)} C${f(-cap)},${f(-1.02 * h)} ${f(cap)},${f(-1.02 * h)} ${f(cap)},${f(rim)} Q0,${f(-0.78 * h)} ${f(-cap)},${f(rim)} Z`,
    gills: `M${f(-cap * 0.92)},${f(rim)} Q0,${f(-0.77 * h)} ${f(cap * 0.92)},${f(rim)}`,
  };
}

export const MUSHROOM_COLOURS = Object.freeze({ stem: '#efe6d2', cap: '#e2cba6', edge: 'rgb(40 32 26 / 0.85)', gills: 'rgb(90 74 60 / 0.9)', foot: 'rgb(30 24 18 / 0.35)' });
