// The release-notes page of every app, drawn here and nowhere else. An app's
// Worker calls env.SHELL.releaseNotes(data, { app, path, icon }) (worker.ts) and
// returns what comes back; it supplies its notes and no markup or CSS, so a
// change to this file is a change to every app's page at the next release.
//
// The headings are the portfolio-app tool's (releaseNoteBlocks() in its
// provider file) and are printed as they come, in the order given; one of the
// form "v1.1.0 \u00b7 30 December 2026" is drawn as a version with its day under
// it. Every value is written as text: a note is stored text. The page has its
// own colours and type, and takes the surface and text colours from the theme.
//
// A pure string function, so it runs in Node tests as well as in the Worker.
import { APPS, type App } from '../src/apps.js';
import { escapeHtml, LOCAL_PATH } from './nav.js';

/** One block of the page: the tool's releaseNoteBlocks() gives these (other fields are ignored). */
export interface ReleaseNoteBlock {
  heading: string;
  notes: string[];
}

export interface ReleaseNotesData {
  blocks: ReleaseNoteBlock[];
  /** When the notes last changed, an ISO 8601 time or day; null when unknown. */
  updated: string | null;
}

export interface ReleaseNotesOptions {
  /** The app's id in src/apps.ts. */
  app: string;
  /** The page's own path on the site, for its canonical link: '/quiz/release-notes'. */
  path: string;
  /** The favicon: a data:image/ URL or a path on this site. */
  icon?: string;
  /**
   * The version production is running, "v1.1.0". Left out (or null), no version
   * is marked "Live". The page cannot know it: the app works it out from the
   * commit it runs (README, 'Release notes').
   */
  live?: string | null;
}

const TITLE = 'Release notes';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const VERSION = /^v(\d+)\.(\d+)\.(\d+)$/;

/** The page's own fonts, served from the build's directory (shell/fonts/). */
export const FONTS = [
  { file: 'newsreader.woff2', family: 'Newsreader', weight: '400 500' },
  { file: 'big-shoulders-800.woff2', family: 'Big Shoulders', weight: '800' },
  { file: 'league-gothic.woff2', family: 'League Gothic', weight: '400' },
  { file: 'public-sans-400.woff2', family: 'Public Sans', weight: '400' },
  { file: 'public-sans-600.woff2', family: 'Public Sans', weight: '600' },
] as const;

/** The line at the head of the footer; empty when `updated` does not start with a day. */
function asOf(updated: string): string {
  const day = updated.slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const month = m && MONTHS[Number(m[2]) - 1];
  if (!month || Number(m[3]) < 1 || Number(m[3]) > 31) return '';
  return `<p class="asof">Last updated <time datetime="${day}">${Number(m[3])} ${month} ${m[1]}</time>.</p>`;
}

function checked(data: ReleaseNotesData | null): ReleaseNoteBlock[] {
  if (data === null) return [];
  if (!Array.isArray(data?.blocks) || (data.updated !== null && typeof data.updated !== 'string')) {
    throw new Error('release notes: data must be null or { blocks, updated }');
  }
  data.blocks.forEach((block, i) => {
    const { heading, notes } = block ?? {};
    if (typeof heading !== 'string' || !Array.isArray(notes) || !notes.every((line) => typeof line === 'string')) {
      throw new Error(`release notes: blocks[${i}] must be { heading: string, notes: string[] }`);
    }
  });
  return data.blocks;
}

const parts = (version: string) => VERSION.exec(version)?.slice(1).map(Number);
const compare = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/**
 * The index of the block marked "Live": the newest listed version that is not
 * newer than `live`, so a running release with no lines of its own leaves the
 * mark on the version below it. -1 for none.
 */
function liveBlock(titles: string[], live: string | null | undefined): number {
  if (live === undefined || live === null) return -1;
  const running = typeof live === 'string' ? parts(live) : undefined;
  if (!running) throw new Error(`release notes: live must be a version like v1.2.3: ${live}`);
  let best = -1;
  titles.forEach((title, i) => {
    const version = parts(title);
    if (version && compare(version, running) <= 0 && (best < 0 || compare(version, parts(titles[best])!) > 0)) best = i;
  });
  return best;
}

/** The notes, or the line that says there are none. Both carry data-release-notes, which the apps' smoke checks look for. */
function notesMarkup(blocks: ReleaseNoteBlock[], live: string | null | undefined): string {
  const headings = blocks.map((block) => block.heading.split(' \u00b7 '));
  const marked = liveBlock(headings.map(([title]) => title), live);
  if (blocks.length === 0) return '<main><p class="none" data-release-notes>No release notes yet.</p></main>';
  const sections = blocks.map(({ notes }, i) => {
    const [title, ...day] = headings[i];
    const badge = i === marked ? '<span class="badge"><i aria-hidden="true"></i>Live</span>' : '';
    const when = day.length === 0 ? '' : `<p>${escapeHtml(day.join(' \u00b7 '))}</p>`;
    return `<section class="release${i === marked ? ' live' : ''}"><div class="head"><div class="tag">${badge}<h2>${escapeHtml(title)}</h2></div>${when}</div><ul>${notes.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul></section>`;
  });
  return `<main data-release-notes>\n${sections.join('\n')}\n</main>`;
}

const css = (assets: string) => `${FONTS.map((f) => `@font-face{font-family:"${f.family}";src:url(${assets}${f.file}) format("woff2");font-weight:${f.weight};font-style:normal;font-display:swap}`).join('\n')}
:root{--m:clamp(16px,3.4vw,56px);--field:#2433b8;--field-ink:#ffffff;--mark:#f6e016;--mark-ink:#10142e;--live:#0b7a3b;--live-ink:#ffffff}
[data-theme="classic-dark"]{--field:#1c2790;--field-ink:#eef1f8;--live:#3ddc84;--live-ink:#06210f}
html{-webkit-text-size-adjust:100%}body{margin:0;background:var(--surface);color:var(--text);font-family:'Public Sans',system-ui,sans-serif;font-size:18px;line-height:1.5;overflow-wrap:break-word}
:focus-visible{outline:2px solid var(--focus);outline-offset:3px}site-slot[name=site-path]{min-width:0;max-width:100%}
.chrome{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px 24px;padding:16px var(--m)}
h1,h2,.foot a{font-weight:800;margin:0}
h1,.foot a{font-family:'Big Shoulders',Impact,sans-serif;line-height:.9}
.stage{background:var(--field);color:var(--field-ink);padding:clamp(32px,4vw,56px) var(--m)}
h1{font-size:clamp(34px,4.9vw,78px)}
.intro{margin:12px 0 0;font-size:20px;max-width:40ch}
main{padding:clamp(24px,3vw,48px) 0}
.none{margin:0;padding:clamp(24px,3vw,40px) var(--m)}
.release{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,8fr);gap:20px 32px;padding:clamp(24px,3vw,40px) var(--m)}
.head{position:sticky;top:24px;align-self:start}
/* every version, the live one too, is drawn alike; the clear border keeps them on one line */
.tag{position:relative;display:inline-block;border:4px solid transparent;margin-left:-4px;padding:0}
h2{font-family:'League Gothic',Impact,sans-serif;font-weight:400;font-size:clamp(44px,6.3vw,101px);line-height:1;letter-spacing:.005em}
.head p{margin:8px 0 0;font-size:18px}
.live .tag{border-color:var(--live);padding:14px 16px 6px;margin:14px 0 0}
.badge{position:absolute;top:0;left:10px;transform:translateY(-50%);display:flex;align-items:center;gap:8px;background:var(--live);color:var(--live-ink);padding:3px 12px 3px 10px;font-size:15px;font-weight:600;line-height:1.3}
.badge i{width:9px;height:9px;border-radius:50%;background:currentColor;animation:pulse 1.6s ease-out infinite}
@keyframes pulse{0%{box-shadow:0 0 0 0 currentColor;opacity:1}70%{box-shadow:0 0 0 7px transparent;opacity:.55}100%{box-shadow:0 0 0 0 transparent;opacity:1}}
@media (prefers-reduced-motion:reduce){.badge i{animation:none}}
.release ul{margin:0;padding:0;list-style:none;display:grid;gap:12px;align-content:start}
.release li{background:var(--surface-2);padding:18px 22px;font-size:18px;line-height:1.55;text-wrap:pretty;min-width:0;overflow-wrap:anywhere}
.foot{background:var(--mark);color:var(--mark-ink);padding:32px var(--m)}
.foot p{margin:0 0 16px;font-weight:600}
.foot a{color:inherit;text-decoration:none;font-size:clamp(45px,10.85vw,182px);text-transform:uppercase;display:block}
@media(max-width:760px){.release{grid-template-columns:1fr}.head{position:static}}`;

/**
 * The page before compose(): it places the site-path slot and the theme picker,
 * which compose() fills, right after whose <meta charset> the theme goes.
 * `assets` is this build's asset directory ('/_site/<id>/'). Throws on an app
 * that is not listed or on malformed input. `apps` is for tests.
 */
export function releaseNotesPage(data: ReleaseNotesData | null, opts: ReleaseNotesOptions, assets: string, apps: readonly App[] = APPS): string {
  const app = apps.find((a) => a.id === opts.app);
  if (!app) throw new Error(`release notes: unknown app: ${opts.app}`);
  const { path, icon } = opts;
  if (typeof path !== 'string' || !LOCAL_PATH.test(path)) throw new Error(`release notes: path must be a path on this site: ${path}`);
  if (icon !== undefined && (typeof icon !== 'string' || !(icon.startsWith('data:image/') || LOCAL_PATH.test(icon)))) {
    throw new Error('release notes: icon must be a data:image/ URL or a path on this site');
  }
  const blocks = checked(data);
  const name = escapeHtml(app.label);
  const home = escapeHtml(app.path);
  const intro = `What has changed in ${escapeHtml(app.sentenceName)}, newest first.`;
  const back = `← ${name}`;
  const updated = blocks.length > 0 && data?.updated ? asOf(data.updated) : '';
  const preloads = FONTS.map((f) => `<link rel="preload" href="${assets}${f.file}" as="font" type="font/woff2" crossorigin>`).join('\n');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}: ${name}</title>
<meta name="description" content="${intro}">
<link rel="canonical" href="${escapeHtml(path)}">
${icon === undefined ? '' : `<link rel="icon" href="${escapeHtml(icon)}">\n`}${preloads}
<style>${css(assets)}</style>
</head>
<body>
<header class="chrome"><site-slot name="site-path" data-tail="${escapeHtml(JSON.stringify([{ label: TITLE }]))}"><a class="back" href="${home}">${back}</a></site-slot><site-theme-picker hide-label=""></site-theme-picker></header>
<div class="stage"><h1>${TITLE}</h1><p class="intro">${intro}</p></div>
${notesMarkup(blocks, opts.live)}
<footer class="foot">${updated}<a href="${home}">${back}</a></footer>
</body>
</html>
`;
}
