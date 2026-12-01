// The trailer's last card: "ParaLLang" in the game's own title lettering (index.css: .hud-title strong), on black, in
// the colour of the spores in the shaft just before it (aesthetic/src/scene/spores.js, #dde8ee; the owner asked for
// it), drawn by the installed Chrome at the footage's size (1280 x 720, twice over).
// Its background is transparent: assemble.sh lays it over the spores falling in the shaft (the owner: the spores go on
// and the name comes up among them).
//   NODE_PATH=<a folder with playwright> node client/scripts/trailer/title.mjs <out.png>
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent;height:100vh;display:grid;place-items:center">
  <strong style="font-family:'Courier New',Courier,monospace;font-weight:700;color:#dde8ee;font-size:124px;letter-spacing:.12em;text-shadow:0 0 18px rgb(221 232 238 / .35)">ParaLLang</strong>
</body></html>`);
await page.screenshot({ path: process.argv[2], omitBackground: true });
await browser.close();
