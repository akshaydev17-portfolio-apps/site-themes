// The release-notes page (shell/releaseNotes.ts) as a reader sees it: the chat
// harness app asks a real site-shell for it over the binding (wrangler dev), and
// headless Chrome reads it over CDP at 1440, 390 and 360 px in both themes. The
// apps' own browser tests check their content only; the layout is checked here.
//
//   npm run build && node shell/test-harness/make-fixtures.mjs && npm run test:notes
//   (CHROME_PATH picks the browser; NOTES_SHOTS=<dir> also saves a page capture of every case)
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { launchChrome } from './cdp.mjs';
import { session } from './session.mjs';

const shots = process.env.NOTES_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

const SIZES = {
  '1440': { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
  '390x844': { width: 390, height: 844, deviceScaleFactor: 3, mobile: true },
  '360x800': { width: 360, height: 800, deviceScaleFactor: 3, mobile: true },
};
const THEMES = ['classic-light', 'classic-dark'];

const MEASURE = `(() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width }; };
  // how many lines of the screen a text takes
  const rows = (el) => { const range = document.createRange(); range.selectNodeContents(el); return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size; };
  return {
    theme: document.documentElement.dataset.theme,
    // the visible width: innerWidth also counts a scrollbar that takes room, as on Linux
    scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
    fonts: [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')))].sort(),
    h1: [...document.querySelectorAll('h1')].map((h) => h.textContent),
    background: getComputedStyle(document.body).backgroundColor,
    blocks: [...document.querySelectorAll('section.release')].map((section) => ({
      headingRows: rows(section.querySelector('h2')), heading: box(section.querySelector('h2')), lines: box(section.querySelector('ul')),
      lineRows: [...section.querySelectorAll('li')].map(rows),
    })),
    live: [...document.querySelectorAll('.badge')].map((b) => ({
      version: b.parentElement.querySelector('h2').textContent, box: box(b), animation: getComputedStyle(b.querySelector('i')).animationName,
    })),
  };
})()`;

let chrome;
before(async () => (chrome = await launchChrome()));
after(() => chrome?.close());

async function open(t, origin, size, theme, which, live = '', motion = 'no-preference') {
  const tab = await chrome.newPage();
  t.after(() => tab.close());
  await tab.call('Emulation.setDeviceMetricsOverride', SIZES[size]);
  if (SIZES[size].mobile) await tab.call('Emulation.setTouchEmulationEnabled', { enabled: true });
  await tab.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion }] });
  await tab.call('Page.enable');
  // The stored choice goes in before the boot script reads it.
  await tab.call('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('site-theme','${theme}')}catch(e){}` });
  await tab.call('Page.navigate', { url: `${origin}/chat-archives/release-notes?case=${which}${live && `&live=${live}`}` });
  const ready = `location.protocol === 'http:' && document.readyState === 'complete' && !!customElements.get('site-theme-picker')`;
  for (let i = 0; i < 100 && !(await tab.evaluate(ready)); i++) await new Promise((r) => setTimeout(r, 100));
  await tab.evaluate('document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))');
  if (shots) {
    const { data } = await tab.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    writeFileSync(join(shots, `${which}-${size}-${theme}.png`), Buffer.from(data, 'base64'));
  }
  return tab;
}

test('the release-notes page at every width and theme', async (t) => {
  const s = await session(t, ['shell/test-harness/apps/chat/wrangler.jsonc', 'shell/wrangler.jsonc']);
  const backgrounds = new Set();
  for (const theme of THEMES) {
    for (const size of Object.keys(SIZES)) {
      for (const which of ['v1', 'long']) {
        await t.test(`${theme} ${size} ${which}`, async (t) => {
          const running = which === 'v1' ? 'v1.0.0' : 'v10.20.30';
          const seen = await (await open(t, s.base, size, theme, which, running)).evaluate(MEASURE);
          assert.equal(seen.theme, theme);
          assert.deepEqual(seen.fonts, ['Big Shoulders', 'League Gothic', 'Newsreader', 'Public Sans'], 'the page\'s own font files loaded');
          assert.deepEqual(seen.live.map((b) => [b.version, b.animation]), [[running, 'pulse']]);
          assert.ok(seen.live[0].box.left >= 0 && seen.live[0].box.right <= seen.clientWidth, 'the label is on the screen');
          assert.deepEqual(seen.h1, ['Release notes']);
          assert.equal(seen.scrollWidth, seen.clientWidth, 'no sideways page scroll');
          assert.equal(seen.blocks.length, which === 'v1' ? 2 : 1);
          for (const block of seen.blocks) {
            assert.equal(block.headingRows, 1, 'the heading is one line');
            if (size === '1440') assert.ok(block.heading.right <= block.lines.left, 'the heading stands beside its lines');
            else assert.ok(block.heading.bottom <= block.lines.top, 'the heading stands above its lines');
            assert.ok(block.lines.right <= seen.clientWidth, 'the lines stay on the screen');
          }
          if (which === 'long') assert.ok(seen.blocks[0].lineRows[0] > 1, 'a long word wraps');
          backgrounds.add(`${theme} ${seen.background}`);
        });
      }
    }
  }
  assert.equal(backgrounds.size, 2, `one background for each theme: ${[...backgrounds]}`);

  await t.test('no `live` marks nothing, and reduced motion stills the pulse', async (t) => {
    const none = await (await open(t, s.base, '1440', 'classic-light', 'v1')).evaluate(MEASURE);
    assert.deepEqual(none.live, []);
    const still = await (await open(t, s.base, '1440', 'classic-light', 'v1', 'v1.0.0', 'reduce')).evaluate(MEASURE);
    assert.deepEqual(still.live.map((b) => b.animation), ['none']);
  });

  await t.test('the theme picker changes the theme', async (t) => {
    const tab = await open(t, s.base, '1440', 'classic-light', 'v1');
    const centre = (expression) => tab.evaluate(`(() => { const r = ${expression}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    const click = async ([x, y]) => {
      for (const type of ['mousePressed', 'mouseReleased']) await tab.call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    const root = `document.querySelector('site-theme-picker').shadowRoot`;
    await click(await centre(`${root}.querySelector('[role="combobox"]')`));
    await click(await centre(`[...${root}.querySelectorAll('[role="option"]')].find((o) => o.textContent.includes('Classic Dark'))`));
    assert.equal(await tab.evaluate('document.documentElement.dataset.theme'), 'classic-dark');
  });
});
