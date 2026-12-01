// Round 246: pictures of the road's map over the new land, written without a browser (the map's painter is pure:
// client/src/roadMap.js). For each seed: the start with its home village, a town, a village from far off, and one
// place in each of the new biomes, found by scanning the landscape.
//
//   node client/scripts/map-shots.mjs [seed ...]      (default: 4242 and 77)
//
// The pictures go to docs/rounds/246/shots/ (or $MAP_SHOTS) as map-<seed>-<what>.png, each pixel of the map drawn
// 3 x 3. Round 250: and a chasm plateau's canyons, and the Red Rock Desert.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { createTerrain } from '../../server/src/road/terrain.js';
import { createGraph } from '../../server/src/road/graph.js';
import { ROAD_MAP, createMapView, renderMap } from '../src/roadMap.js';

const OUT = process.env.MAP_SHOTS ? resolve(process.env.MAP_SHOTS) : resolve(import.meta.dirname, '..', '..', 'docs', 'rounds', '246', 'shots');
const ZOOM = 3;

// A PNG of RGBA pixels: the signature, a header, the rows deflated, an end. Each chunk carries its CRC.
const CRC = new Int32Array(256).map((unused, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (buffer) => { let c = -1; for (const byte of buffer) c = CRC[(c ^ byte) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
}
function png({ width, height, data }, zoom = ZOOM) {
  const [w, h] = [width * zoom, height * zoom];
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y += 1) {
    const row = y * (w * 4 + 1);
    for (let x = 0; x < w; x += 1) {
      const from = (Math.floor(y / zoom) * width + Math.floor(x / zoom)) * 4;
      raw.set(data.subarray(from, from + 4), row + 1 + x * 4);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w, 0);
  header.writeUInt32BE(h, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

mkdirSync(OUT, { recursive: true });
const seeds = process.argv.slice(2).map(Number).filter(Boolean);
for (const seed of seeds.length ? seeds : [4242, 77]) {
  const terrain = createTerrain(seed);
  const graph = createGraph(terrain);
  const shot = (what, points, options = {}) => {
    const view = createMapView(points, options);
    const started = process.hrtime.bigint();
    const picture = renderMap(terrain, view);
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    const file = resolve(OUT, `map-${seed}-${what}.png`);
    writeFileSync(file, png(picture));
    console.log(`${file}  (${(1 / view.scale).toFixed(0)} m to the unit, painted in ${ms.toFixed(0)} ms)`);
  };
  const round = (x, z, reach) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => { const [px, pz] = [x + sx * reach, z + sz * reach]; return { x: px, z: pz, y: Math.max(0, terrain.heightAt(px, pz)) }; });

  // The settlements within 60 cells of the origin, the nearest first.
  const towns = new Map();
  for (let i = -60; i <= 60; i += 1) for (let j = -60; j <= 60; j += 1) { const town = terrain.towns.ofCell(i, j); if (town) towns.set(town.id, town); }
  const nearest = [...towns.values()].sort((a, b) => Math.hypot(a.cx, a.cz) - Math.hypot(b.cx, b.cz));
  const home = towns.get('0,0');
  const start = graph.node(graph.start);
  console.log(`seed ${seed}: ${nearest.length} settlements within 60 cells; home village ${home ? `${home.name} (${home.w} x ${home.h})` : 'none'}`);
  // The start as the game's map frames it: the sites round the player.
  shot('start', graph.nodesNear(start.x, start.z, 3));
  if (home) shot('home-village', round(home.cx, home.cz, 170));
  const town = nearest.find((candidate) => candidate.kind === 'town');
  if (town) {
    console.log(`  town ${town.name} (${town.w} x ${town.h}) at ${town.cx.toFixed(0)}, ${town.cz.toFixed(0)}, ${town.biome}`);
    shot('town', round(town.cx, town.cz, 260));
    shot('town-far', round(town.cx, town.cz, 900)); // the farthest the game's map goes
    shot('town-journey', round(town.cx, town.cz, 5000), { farthest: ROAD_MAP.journey });
  }
  const village = nearest.find((candidate) => candidate.kind === 'village' && candidate.id !== '0,0');
  if (village) shot('village', round(village.cx, village.cz, 200));
  // One place in each of the new biomes: the nearest point of a coarse scan whose surroundings are the same biome.
  for (const biome of ['desert', 'redwood', 'emberwood', 'blossom', 'savanna', 'peaks', 'mesa']) {
    let best = null;
    for (let x = -14000; x <= 14000; x += 350) {
      for (let z = -14000; z <= 14000; z += 350) {
        if (terrain.biomeAt(x, z) !== biome || terrain.heightAt(x, z) < 3) continue;
        if (![[300, 0], [-300, 0], [0, 300], [0, -300]].every(([dx, dz]) => terrain.biomeAt(x + dx, z + dz) === biome && terrain.heightAt(x + dx, z + dz) > 1)) continue;
        if (!best || Math.hypot(x, z) < Math.hypot(best.x, best.z)) best = { x, z };
      }
    }
    if (best) shot(biome, round(best.x, best.z, biome === 'peaks' ? 800 : 420));
    else console.log(`  no ${biome} found within 14 km`);
  }
  // Round 250: the nearest canyon of a wooded chasm plateau, near and from further off.
  let canyon = null;
  for (let r = 2000; r < 14000 && !canyon; r += 120) {
    for (let a = 0; a < 6.28 && !canyon; a += 0.05) {
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      if (terrain.plateauAt(x, z) === 1 && terrain.canyonAt(x, z) < 8 && !['mesa', 'desert'].includes(terrain.biomeAt(x, z)) && terrain.heightAt(x + 120, z) > 20) canyon = { x, z };
    }
  }
  if (canyon) { shot('plateau-canyon', round(canyon.x, canyon.z, 300)); shot('plateau-far', round(canyon.x, canyon.z, 900)); }
}
