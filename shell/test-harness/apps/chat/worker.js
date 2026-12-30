// Harness copy of ai-chat-archive/frontend/worker.js with the proposed site-shell hook (README §Wiring an app).
/**
 * Serves the static export of the archive at /chat-archives/*.
 *
 * The Next.js app is exported to `out/` and uploaded as static assets; this
 * Worker's only job is to route the one dynamic path — a story permalink
 * `/chat-archives/<share-id>` — onto the single prerendered `[id]` page
 * (`chat-archives/_story.html`). The client reads the real id from the URL, so
 * one HTML file serves every story.
 *
 * Everything else falls through to the ASSETS binding, which applies Cloudflare's
 * clean-URL HTML handling (`/chat-archives` → `chat-archives.html`) and serves
 * the `_next/*` chunks and `vendors/*` marks.
 */
const NOTES_PATH = '/chat-archives/release-notes';
// What an app reads from its own store, as releaseNoteBlocks() gives it.
const NOTES = {
  v1: {
    blocks: [
      { kind: 'version', heading: 'v1.0.0 \u00b7 30 December 2026', notes: ['Added a release notes page.'] },
      { kind: 'before', heading: 'Before v1.0.0', notes: ['Stories are filed by day.', 'A "quoted" <b>line</b> & one with + and -.'] },
    ],
    updated: '2026-12-30T09:00:00Z',
  },
  // the widest heading the column is sized for, and a word no line can hold
  long: {
    blocks: [{ heading: 'v10.20.30 \u00b7 30 September 2027', notes: [`A long word: ${'unbroken'.repeat(40)}`] }],
    updated: '2027-09-30T09:00:00Z',
  },
  bad: { blocks: 'not a list', updated: null },
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // site-shell's files, through this route until akshayprabhakant.com/_site/* is routed.
    if (url.pathname.startsWith('/chat-archives/_site/') && env.SHELL) {
      return env.SHELL.fetch(new Request(new URL(url.pathname.slice('/chat-archives'.length), url), request));
    }
    // Stands in for the zone's akshayprabhakant.com/_site/* route, which a local session does not have.
    if (url.pathname.startsWith('/_site/') && env.SHELL) return env.SHELL.fetch(request);
    // The release-notes page: site-shell draws it whole (README §Release notes).
    if (url.pathname === NOTES_PATH) return releaseNotes(env, NOTES[url.searchParams.get('case')] ?? null, url.searchParams.get('live'));
    // Share ids are UUIDs; `login`, `desk`, `_story`, and the front page are not.
    const target = /^\/chat-archives\/[0-9a-fA-F-]{36}\/?$/.test(url.pathname)
      ? new URL('/chat-archives/_story', url)
      : request;
    const page = () => env.ASSETS.fetch(target);
    return withShell(await page(), env, page, 'chat', '/chat-archives/_site/');
  },
};

// The shared site parts (site-themes/shell): compose() adds the theme to the
// page as it streams out. Fail open: unbound, failing or unreachable site-shell
// serves the page exactly as built. The body went to site-shell with the call,
// so the fallback fetches the page again (a static asset: free).
async function withShell(res, env, refetch, app, assetBase) {
  const type = res.headers.get('content-type') || '';
  if (!env.SHELL || res.status !== 200 || !type.startsWith('text/html')) return res;
  try {
    return await env.SHELL.compose(res, { app, assetBase });
  } catch (err) {
    console.error('site-shell: compose failed, serving the page as built:', String(err));
    return refetch();
  }
}

// The release-notes page. The app supplies its notes and nothing about the look.
// If site-shell is unbound, lacks the method or throws, it answers a bare list.
// `live` is the version production runs, from `?live=` here; a real app works it
// out from the commit it runs.
async function releaseNotes(env, data, live) {
  try {
    return await env.SHELL.releaseNotes(data, { app: 'chat', path: NOTES_PATH, live });
  } catch (err) {
    console.error('site-shell: release notes failed, serving the bare list:', String(err));
    return bareNotes(data);
  }
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function bareNotes(data) {
  const blocks = Array.isArray(data?.blocks) ? data.blocks : [];
  const list = blocks.map((b) => `<li><h2>${esc(b.heading)}</h2><ul>${b.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></li>`).join('');
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Release notes</title><h1>Release notes</h1>` +
      (list ? `<ol data-release-notes>${list}</ol>` : '<p class="none" data-release-notes>No release notes yet.</p>'),
    { headers: { 'content-type': 'text/html; charset=utf-8' } },
  );
}
