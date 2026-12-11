// The trailer's last card: "JOURNATHAN RETURNS" (the game's name in capitals: Inkspore until the owner renamed it on 2026-12-06;
// set on two lines, JOURNATHAN over RETURNS, so the letters keep the size INKSPORE had) in the game's own title lettering (index.css: .hud-title strong), in the colour
// of the spores in the shaft just before it (aesthetic/src/scene/spores.js, #dde8ee; the owner asked for it), drawn by
// the installed Chrome at the footage's size (1280 x 720, twice over).
// The owner (2026-12-01): two parallel white lines, alike, as between a line and its translation in the game; they part,
// and the name appears between them. The lines are drawn out from the middle together, then move apart, one up and one
// down, and the name is uncovered in the widening space between them as it fades in.
// Frames go to <out>/NNNN.png with a transparent background: assemble.sh lays them over the spores falling in the shaft
// (the owner: the spores go on and the name comes up among them). The times are seconds of the finished trailer.
//   NODE_PATH=<a folder with playwright> node client/scripts/trailer/title.mjs <out> [--fps 30] [--seconds 7]
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const args = process.argv.slice(2);
const flag = (name, fallback) => { const at = args.indexOf(`--${name}`); return at >= 0 ? args[at + 1] : fallback; };
const OUT = resolve(args[0]);
const FPS = Number(flag('fps', 30));
const SECONDS = Number(flag('seconds', 7));
const TIMES = { draw: [0.4, 1.3], part: [1.5, 3.4], text: [1.7, 3.6] }; // [from, to] in seconds
const LINE = { thickness: 5, gap: 12, apart: 162 }; // px at 1280 x 720: each line's centre this far from the middle once parted (92 for one line)

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent;height:100vh;overflow:hidden">
  <div id="card" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)">
    <strong id="name" style="display:block;font-family:'Courier New',Courier,monospace;font-weight:700;color:#dde8ee;font-size:124px;line-height:1;text-align:center;letter-spacing:.12em;margin-right:-.12em;text-shadow:0 0 18px rgb(221 232 238 / .35)"><span style="display:block">JOURNATHAN</span><span style="display:block;margin-top:.14em">RETURNS</span></strong>
  </div>
  <i id="top" style="position:absolute;left:50%;top:50%;background:#fff;box-shadow:0 0 14px rgb(255 255 255 / .45)"></i>
  <i id="bottom" style="position:absolute;left:50%;top:50%;background:#fff;box-shadow:0 0 14px rgb(255 255 255 / .45)"></i>
</body></html>`);
await page.evaluate(() => document.fonts.ready);

for (let frame = 0; frame < Math.round(SECONDS * FPS); frame += 1) {
  await page.evaluate(({ t, TIMES, LINE }) => {
    const ease = (from, to) => { const u = Math.min(1, Math.max(0, (t - from) / (to - from))); return u * u * (3 - 2 * u); };
    const name = document.getElementById('name');
    const width = name.getBoundingClientRect().width + 48;
    const drawn = ease(...TIMES.draw);
    const offset = LINE.gap / 2 + LINE.thickness / 2 + (LINE.apart - LINE.gap / 2 - LINE.thickness / 2) * ease(...TIMES.part);
    for (const [id, sign] of [['top', -1], ['bottom', 1]]) {
      const line = document.getElementById(id);
      Object.assign(line.style, { width: `${width}px`, height: `${LINE.thickness}px`, opacity: drawn > 0 ? 1 : 0, transform: `translate(-50%, ${sign * offset - LINE.thickness / 2}px) scaleX(${drawn})` });
    }
    // The name shows only between the lines' inner edges, so it is uncovered as they part.
    const open = Math.max(0, offset - LINE.thickness / 2);
    const card = document.getElementById('card');
    const half = card.getBoundingClientRect().height / 2;
    const cut = half - open; // below 0 once parted: the glow round the letters is not cut off
    Object.assign(card.style, { clipPath: `inset(${cut}px -40px ${cut}px -40px)`, opacity: ease(...TIMES.text) });
  }, { t: frame / FPS, TIMES, LINE });
  await page.screenshot({ path: join(OUT, `${String(frame).padStart(4, '0')}.png`), omitBackground: true });
}
await browser.close();
console.log(`title: ${Math.round(SECONDS * FPS)} frames at ${FPS} fps in ${OUT}`);
