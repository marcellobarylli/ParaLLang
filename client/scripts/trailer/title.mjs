// The trailer's last card: "ParaLLang" in the game's own title lettering (index.css: .hud-title strong), gold on
// black, drawn by the installed Chrome at the footage's size (1280 x 720, twice over).
//   NODE_PATH=<a folder with playwright> node client/scripts/trailer/title.mjs <out.png>
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.setContent(`<!doctype html><html><body style="margin:0;background:#000;height:100vh;display:grid;place-items:center">
  <strong style="font-family:'Courier New',Courier,monospace;font-weight:700;color:#e4b847;font-size:124px;letter-spacing:.12em;text-shadow:4px 4px 0 #3a2c08">ParaLLang</strong>
</body></html>`);
await page.screenshot({ path: process.argv[2] });
await browser.close();
