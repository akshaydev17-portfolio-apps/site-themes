// The pre-prod copy of site-shell: its ribbon (shell/preprod.ts) and its config
// (shell/wrangler.jsonc, env.preprod) as wrangler itself resolves it, which is
// what `wrangler deploy --env preprod` uploads. What the copy serves is tested
// in workerd by shell/test-harness/harness.test.mjs.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { unstable_readConfig } from 'wrangler';
import { HOME_REQUEST_HEADERS, RIBBON, RIBBON_COLORS, RIBBON_TEXT, withRibbon } from '../shell/preprod.js';
import { contrastRatio } from '../src/contrast.js';
import { THEMES } from '../src/themes.js';

const LIVE_HOST = 'akshayprabhakant.com';
const PREPROD_HOST = `preprod.${LIVE_HOST}`;
const config = fileURLToPath(new URL('../../shell/wrangler.jsonc', import.meta.url));
const hostOf = (pattern: string) => pattern.replace(/^https?:\/\//, '').split('/')[0];

test('the ribbon is one marked <style> that draws "PRE-PROD" and cannot break out of it', () => {
  const m = /^<style data-site-shell>([^<>]*)<\/style>$/.exec(RIBBON);
  assert.ok(m, 'one <style data-site-shell>, with no markup inside');
  const css = m[1];
  assert.match(css, /^html::before\{[^{}]*\}$/, 'a single rule, on html::before: no element is added to the page');
  assert.ok(css.includes(`content:"${RIBBON_TEXT}"`));
  assert.equal(RIBBON_TEXT, 'PRE-PROD');
  for (const decl of ['position:fixed', 'pointer-events:none', 'z-index:2147483647']) assert.ok(css.includes(decl), decl);
});

test('the ribbon is readable, and stands out from the page in every theme', () => {
  assert.ok(contrastRatio(RIBBON_COLORS.text, RIBBON_COLORS.background) >= 4.5, 'its text on its own background (WCAG 1.4.3)');
  for (const theme of THEMES) {
    for (const bg of ['surface', 'surface2', 'card'] as const) {
      const ratio = contrastRatio(RIBBON_COLORS.background, theme.color[bg]);
      assert.ok(ratio >= 3, `${theme.id}: the ribbon against ${bg} is ${ratio.toFixed(2)}:1 (WCAG 1.4.11 asks 3:1)`);
    }
  }
});

test('withRibbon() adds the ribbon after the inline head markup and changes nothing else', () => {
  const build = { id: '0123456789ab', inline: '<script data-site-shell>boot()</script>', scripts: ['site.js'] };
  const shown = withRibbon(build);
  assert.deepEqual(shown, { ...build, inline: build.inline + RIBBON });
  assert.equal(build.inline, '<script data-site-shell>boot()</script>', 'the live build is not changed');
});

test('the homepage request from the pre-prod copy carries no header that passes a sign-in gate', () => {
  assert.deepEqual(HOME_REQUEST_HEADERS, ['accept', 'accept-language', 'user-agent']);
});

test('env.preprod resolves to site-shell-preprod on the pre-prod hostname only, with nothing inherited from the live Worker', () => {
  const preprod = unstable_readConfig({ config, env: 'preprod' });
  assert.equal(preprod.name, 'site-shell-preprod');
  // The whole hostname as a Custom Domain, and no route anywhere else: not on the live host, not site-wide.
  assert.deepEqual(preprod.routes, [{ pattern: PREPROD_HOST, custom_domain: true }]);
  assert.equal(preprod.workers_dev, false, 'no workers.dev address outside the sign-in gate');
  assert.equal(preprod.preview_urls, false, 'no preview URL outside the sign-in gate');
  assert.deepEqual(preprod.triggers, { crons: [] });
  assert.deepEqual(preprod.vars, { ASSET_BASE: '/_site/', HOME_ORIGIN: `https://${LIVE_HOST}`, PREPROD_HOST });
  for (const kind of ['services', 'd1_databases', 'r2_buckets', 'kv_namespaces'] as const) assert.deepEqual(preprod[kind], [], kind);
});

test('the live config is as it was: site-shell on its two routes, with no pre-prod marker', () => {
  const live = unstable_readConfig({ config });
  assert.equal(live.name, 'site-shell');
  assert.deepEqual(live.routes, [
    { pattern: `${LIVE_HOST}/_site/*`, zone_name: LIVE_HOST },
    { pattern: `${LIVE_HOST}/`, zone_name: LIVE_HOST },
  ]);
  assert.deepEqual(live.vars, { ASSET_BASE: '/_site/', HOME_ORIGIN: `https://${LIVE_HOST}` });
  for (const route of live.routes ?? []) {
    assert.equal(hostOf(typeof route === 'string' ? route : route.pattern), LIVE_HOST);
  }
});
