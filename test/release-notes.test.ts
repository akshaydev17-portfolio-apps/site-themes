// The release-notes page's markup (shell/releaseNotes.ts). The RPC around it
// runs in the harness (shell/test-harness/harness.test.mjs) and its layout in
// shell/test-harness/release-notes.browser.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FONTS, releaseNotesPage, type ReleaseNotesData } from '../shell/releaseNotes.js';
import { APPS } from '../src/apps.js';

const ASSETS = '/_site/0123456789ab/';
const OPTS = { app: 'atlas', path: '/elections/release-notes/' };
const NONE = '<p class="none" data-release-notes>No release notes yet.</p>';
const LIVE = '<span class="badge"><i aria-hidden="true"></i>Live</span>';
const page = (data: ReleaseNotesData | null, opts: { app: string; path: string; icon?: string; live?: string | null } = OPTS) => releaseNotesPage(data, opts, ASSETS);
const data = (updated: string | null, blocks = [{ heading: 'Before v1.0.0', notes: ['One.'] }]): ReleaseNotesData => ({ updated, blocks });

test('a version, a date and a "Before" block, in the order given, headings verbatim', () => {
  const html = page(data('2026-12-30T09:00:00Z', [
    { heading: 'v1.0.0 \u00b7 30 December 2026', notes: ['Added a page.', 'Fixed a link.'] },
    { heading: '29 December 2026', notes: ['A day block.'] },
    { heading: 'Before v1.0.0', notes: ['Earlier.'] },
  ]));
  const section = (title: string, day: string, lines: string) =>
    `<section class="release"><div class="head"><div class="tag"><h2>${title}</h2></div>${day}</div><ul>${lines}</ul></section>`;
  assert.ok(html.includes(
    '<main data-release-notes>\n' +
      section('v1.0.0', '<p>30 December 2026</p>', '<li>Added a page.</li><li>Fixed a link.</li>') + '\n' +
      section('29 December 2026', '', '<li>A day block.</li>') + '\n' +
      section('Before v1.0.0', '', '<li>Earlier.</li>') + '\n</main>',
  ));
  assert.ok(html.includes('<footer class="foot"><p class="asof">Last updated <time datetime="2026-12-30">30 December 2026</time>.</p>'));
  assert.ok(!html.includes(NONE));
  assert.ok(!html.includes(LIVE), 'no `live`, no mark');
});

const releases = data(null, [
  { heading: 'v1.10.0 \u00b7 3 March 2027', notes: ['c'] },
  { heading: 'v1.2.0 \u00b7 2 February 2027', notes: ['b'] },
  { heading: 'v1.0.0 \u00b7 30 December 2026', notes: ['a'] },
  { heading: 'Before v1.0.0', notes: ['z'] },
]);
/** The titles of the versions marked "Live". */
const marked = (live: string | null | undefined) =>
  [...page(releases, { ...OPTS, live }).matchAll(/<section class="release live">.*?<h2>(.*?)<\/h2>/g)].map((m) => m[1]);

test('"Live" marks the version the app says is running, and only that one', () => {
  assert.deepEqual(marked('v1.10.0'), ['v1.10.0']);
  assert.deepEqual(marked('v1.2.0'), ['v1.2.0'], 'after a rollback the newer version is not marked');
  assert.equal(page(releases, { ...OPTS, live: 'v1.2.0' }).split(LIVE).length, 2);
});

test('a running version with no lines of its own leaves "Live" on the version below it, by number', () => {
  assert.deepEqual(marked('v1.9.9'), ['v1.2.0']);
  assert.deepEqual(marked('v2.0.0'), ['v1.10.0']);
});

test('nothing is marked without `live`, or when it is older than every listed version', () => {
  for (const live of [undefined, null, 'v0.9.0']) {
    assert.deepEqual(marked(live), [], String(live));
    assert.ok(!page(releases, { ...OPTS, live }).includes(LIVE));
  }
});

test('headings, lines, the path and the icon are written as text', () => {
  const html = page(data(null, [{ heading: '<script>x()</script>', notes: [`a & "b" 'c' </li>`] }]), {
    ...OPTS,
    path: '/elections/"><b>',
    icon: 'data:image/svg+xml,"><script>',
  });
  assert.ok(html.includes('<h2>&lt;script&gt;x()&lt;/script&gt;</h2></div></div><ul><li>a &amp; &quot;b&quot; &#39;c&#39; &lt;/li&gt;</li></ul>'));
  assert.ok(html.includes('<link rel="canonical" href="/elections/&quot;&gt;&lt;b&gt;">'));
  assert.ok(html.includes('<link rel="icon" href="data:image/svg+xml,&quot;&gt;&lt;script&gt;">'));
  assert.ok(!html.includes('<script'));
});

test('no data and no blocks both say there are no notes yet, with no "Last updated"', () => {
  for (const html of [page(null), page(data('2026-12-30', []))]) {
    assert.ok(html.includes(NONE));
    assert.ok(!html.includes('class="asof"'));
    assert.ok(!html.includes('<section'));
  }
});

test('"Last updated" is the day of `updated`, and is left out when that is not a day', () => {
  assert.ok(page(data('2027-01-02')).includes('<time datetime="2027-01-02">2 January 2027</time>'));
  for (const updated of [null, '', 'yesterday', '2027-13-01', '2027-01-32', '2027-01-00T00:00:00Z', '"><b>']) {
    assert.ok(!page(data(updated)).includes('class="asof"'), String(updated));
  }
});

test('each listed app gets its own name, intro, trail fallback and way back', () => {
  for (const app of APPS) {
    const html = page(null, { app: app.id, path: '/x' });
    assert.ok(html.includes(`<title>Release notes: ${app.label}</title>`), app.id);
    assert.ok(html.includes(`<p class="intro">What has changed in ${app.sentenceName}, newest first.</p>`), app.id);
    assert.ok(html.includes(`<a class="back" href="${app.path}">← ${app.label}</a></site-slot>`), app.id);
    assert.ok(html.includes(`<footer class="foot"><a href="${app.path}">← ${app.label}</a></footer>`), app.id);
  }
});

test('one h1, the slot and picker compose() fills, the font from this build, and no icon unless given', () => {
  const html = page(null);
  assert.equal(html.match(/<h1\b/g)?.length, 1);
  assert.ok(html.includes('data-tail="[{&quot;label&quot;:&quot;Release notes&quot;}]"'));
  assert.ok(html.includes('<site-theme-picker hide-label=""></site-theme-picker>'));
  for (const { file } of FONTS) {
    assert.ok(html.includes(`<link rel="preload" href="${ASSETS}${file}" as="font" type="font/woff2" crossorigin>`), file);
    assert.ok(html.includes(`src:url(${ASSETS}${file})`), file);
  }
  assert.ok(!html.includes('rel="icon"'));
});

test('an unknown app and malformed input throw, so the app answers its bare list', () => {
  const bad: [string, () => string][] = [
    ['unknown app', () => page(null, { app: 'nope', path: '/x' })],
    ['path off the site', () => page(null, { ...OPTS, path: '//evil.example/' })],
    ['path that is a URL', () => page(null, { ...OPTS, path: 'https://evil.example/' })],
    ['live that is no version', () => page(null, { ...OPTS, live: 'latest' })],
    ['icon of another kind', () => page(null, { ...OPTS, icon: 'javascript:alert(1)' })],
  ];
  const shapes: unknown[] = [
    undefined, 'notes', {}, { blocks: 'x', updated: null }, { blocks: [] }, { blocks: [], updated: 5 },
    { blocks: [null], updated: null }, { blocks: [{ heading: 1, notes: [] }], updated: null },
    { blocks: [{ heading: 'h', notes: 'n' }], updated: null }, { blocks: [{ heading: 'h', notes: [1] }], updated: null },
  ];
  for (const shape of shapes) bad.push([JSON.stringify(shape) ?? 'undefined', () => page(shape as ReleaseNotesData)]);
  for (const [why, run] of bad) assert.throws(run, /release notes:/, why);
});
