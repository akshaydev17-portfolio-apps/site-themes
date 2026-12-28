// The pre-prod ribbon (shell/preprod.ts) in headless Chrome over CDP, at a
// desktop (1440x900) and a portrait phone (390x844), in both themes, on a page
// shaped like the homepage (the site row and the theme picker on its top line):
// - it is drawn: "PRE-PROD", fixed to the top edge, centred, on the screen;
// - it moves nothing: every box on the page is where it is without the ribbon,
//   and the page gets no sideways scroll;
// - it takes no clicks: a link under it is still the thing clicked;
// - its text meets 4.5:1 on its own background, as Chrome computes the colours.
// A page composed by the live Worker has no ribbon at all.
//
//   npm run build && npm run test:ribbon   (CHROME_PATH picks the browser;
//   RIBBON_SHOTS=<dir> also saves a page capture of every case there)
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sitePathMarkup } from '../../build/shell/nav.js';
import { RIBBON, RIBBON_TEXT, withRibbon } from '../../build/shell/preprod.js';
import { launchChrome } from './cdp.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../..');
const build = JSON.parse(readFileSync(join(repo, 'shell/generated/build.json'), 'utf8'));
const siteJs = readFileSync(join(repo, `shell/public/_site/${build.id}/site.js`), 'utf8');
const scratch = mkdtempSync(join(tmpdir(), 'site-shell-ribbon-'));
const shots = process.env.RIBBON_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

const SIZES = {
  '1440': { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
  '390x844': { width: 390, height: 844, deviceScaleFactor: 3, mobile: true },
};
const THEMES = ['classic-light', 'classic-dark'];

/** A page as compose() leaves it: the live head block, or the pre-prod copy's. A link spans the top edge, under the ribbon. */
function page(theme, preprod) {
  const inline = (preprod ? withRibbon(build) : build).inline;
  const slot = `<site-slot name="site-path">${sitePathMarkup('home', [])}</site-slot>`;
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    // The stored choice goes in before the boot script reads it.
    `<script>try{localStorage.setItem('site-theme','${theme}')}catch(e){}</script>${inline}` +
    '<style>body{margin:0;padding:0 16px 16px;background:var(--surface);color:var(--text);font-family:var(--font-serif,Georgia,serif)}' +
    '#under{display:block;height:44px;margin:0 -16px;color:inherit}' +
    '.topline{display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:44px}.topline site-slot{flex:1 1 auto;min-width:0}' +
    'h1{font-weight:400;font-size:26px;margin:16px 0}</style></head><body>' +
    '<a id="under" href="#under">Skip to content</a>' +
    `<header><div class="topline">${slot}<site-theme-picker hide-label></site-theme-picker></div><h1>Akshay Prabhakant</h1></header>` +
    '<main><p>Page content.</p></main>' +
    `<script>${siteJs}</script></body></html>`;
  const file = join(scratch, `${preprod ? 'preprod' : 'live'}-${theme}.html`);
  writeFileSync(file, html);
  return pathToFileURL(file).href;
}

const MEASURE = `(() => {
  const rect = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100); };
  const ribbon = getComputedStyle(document.documentElement, '::before');
  const px = (v) => parseFloat(v);
  return {
    theme: document.documentElement.dataset.theme,
    page: { scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight, innerWidth, innerHeight },
    boxes: Object.fromEntries(['#under', 'header', '.sp-apps', 'site-theme-picker', 'h1', 'main'].map((s) => [s, rect(document.querySelector(s))])),
    ribbon: { content: ribbon.content, position: ribbon.position, top: px(ribbon.top), width: px(ribbon.width), height: px(ribbon.height),
      pointerEvents: ribbon.pointerEvents, color: ribbon.color, background: ribbon.backgroundColor },
    // What a click on the middle of the top edge lands on.
    hit: document.elementFromPoint(innerWidth / 2, 8)?.id ?? null,
  };
})()`;

/** WCAG relative-luminance contrast of two computed rgb() colours. */
function contrast(a, b) {
  const lum = (c) => {
    const [r, g, bl] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

let chrome;
before(async () => (chrome = await launchChrome()));
after(async () => {
  await chrome?.close();
  rmSync(scratch, { recursive: true, force: true });
});

async function measure(t, url, size, shot) {
  const tab = await chrome.newPage();
  t.after(() => tab.close());
  await tab.call('Emulation.setDeviceMetricsOverride', SIZES[size]);
  if (SIZES[size].mobile) await tab.call('Emulation.setTouchEmulationEnabled', { enabled: true });
  await tab.call('Page.enable');
  await tab.call('Page.navigate', { url });
  for (let i = 0; i < 50 && (await tab.evaluate('document.readyState')) !== 'complete'; i++) await new Promise((r) => setTimeout(r, 100));
  await tab.evaluate('document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))');
  if (shots && shot) {
    const { data } = await tab.call('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(shots, `${shot}.png`), Buffer.from(data, 'base64'));
  }
  return tab.evaluate(MEASURE);
}

for (const theme of THEMES) {
  for (const size of Object.keys(SIZES)) {
    test(`${theme} ${size}: the ribbon is drawn at the top edge, moves nothing, takes no clicks and is readable`, async (t) => {
      const live = await measure(t, page(theme, false), size, `live-${size}-${theme}`);
      const pre = await measure(t, page(theme, true), size, `preprod-${size}-${theme}`);
      assert.equal(pre.theme, theme);

      assert.equal(live.ribbon.content, 'none', 'a page composed by the live Worker has no ribbon');
      assert.equal(pre.ribbon.content, JSON.stringify(RIBBON_TEXT));
      assert.equal(pre.ribbon.position, 'fixed');
      assert.equal(pre.ribbon.top, 0, 'at the top edge');
      assert.ok(pre.ribbon.width > 40 && pre.ribbon.width < pre.page.innerWidth / 2, `a small tab, wholly on the screen: ${pre.ribbon.width} px wide`);
      assert.ok(pre.ribbon.height > 12 && pre.ribbon.height <= 24, `${pre.ribbon.height} px high`);

      assert.deepEqual(pre.boxes, live.boxes, 'every box is where it is without the ribbon');
      assert.deepEqual(pre.page, live.page, 'the page is the same size');
      assert.ok(pre.page.scrollWidth <= pre.page.innerWidth, `no sideways page scroll: ${JSON.stringify(pre.page)}`);

      assert.equal(pre.ribbon.pointerEvents, 'none');
      assert.equal(live.hit, 'under');
      assert.equal(pre.hit, 'under', 'a click on the ribbon lands on the link under it');

      const ratio = contrast(pre.ribbon.color, pre.ribbon.background);
      assert.ok(ratio >= 4.5, `${pre.ribbon.color} on ${pre.ribbon.background} is ${ratio.toFixed(2)}:1`);
    });
  }
}

test('the ribbon is the one thing the pre-prod head block adds', () => {
  assert.equal(withRibbon(build).inline, build.inline + RIBBON);
});
