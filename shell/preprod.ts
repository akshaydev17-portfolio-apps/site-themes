// What only the pre-prod copy of site-shell does. The copy is the Worker
// site-shell-preprod (shell/wrangler.jsonc, env.preprod); it is the one whose
// PREPROD_HOST var is set, and nothing here runs on the live Worker.
//
// - The ribbon: a small "PRE-PROD" tab at the top of every page this copy
//   composes, so a pre-prod page is never taken for the live one. It is one
//   <style> appended to the head block compose() already inserts, drawn as
//   html::before: no element is added to the page, so an app's markup and its
//   hydration see nothing new. It is fixed in place, takes no clicks, and has
//   its own two colours, so it looks the same in every theme.
// - The homepage request: this copy composes the live homepage, so the request
//   it sends to HOME_ORIGIN leaves the pre-prod host. It carries only the
//   headers listed below. A visitor's request to the pre-prod host holds what
//   passes its sign-in gate (the Cloudflare Access cookie and token, or a
//   service token's id and secret); none of that may go to another host.
//
// No imports: the Node tests read this file as well as the Worker.

/** The ribbon's text; also what the tests look for. */
export const RIBBON_TEXT = 'PRE-PROD';
/** The ribbon's colours: white on burnt orange, 5.0:1; the orange is at least 3:1 against every theme's page (test/preprod.test.ts). */
export const RIBBON_COLORS = { text: '#FFFFFF', background: '#B45309' };

const RIBBON_CSS =
  `html::before{content:"${RIBBON_TEXT}";position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:2147483647;` +
  'box-sizing:border-box;margin:0;padding:2px 10px;border-radius:0 0 6px 6px;' +
  `background:${RIBBON_COLORS.background};color:${RIBBON_COLORS.text};` +
  'font:600 11px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.08em;text-transform:none;' +
  'white-space:nowrap;pointer-events:none}';

/** The ribbon as head markup, marked like everything else site-shell inserts. */
export const RIBBON = `<style data-site-shell>${RIBBON_CSS}</style>`;

/** `build` with the ribbon after its inline head markup; nothing else changes, the build id included. */
export function withRibbon<B extends { inline: string }>(build: B): B {
  return { ...build, inline: build.inline + RIBBON };
}

/** The only request headers the pre-prod copy passes on to the live homepage's origin. */
export const HOME_REQUEST_HEADERS: readonly string[] = ['accept', 'accept-language', 'user-agent'];
