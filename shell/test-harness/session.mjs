// One `wrangler dev` session of the harness, on local workerd with no Cloudflare
// account. Used by harness.test.mjs and release-notes.browser.test.mjs.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..');
const wrangler = join(repo, 'node_modules/.bin/wrangler');
const scratch = mkdtempSync(join(tmpdir(), 'site-shell-harness-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

// Each test file runs in its own process; the offset keeps two files run at once apart.
let nextPort = 18801 + (process.pid % 50) * 20;

/**
 * Starts one wrangler dev session and stops it when the test ends. The dev
 * registry is private to this run: a site-shell left running by any other
 * session would otherwise answer this session's SHELL binding.
 */
export async function session(t, configs, vars = {}, extra = []) {
  const port = nextPort++;
  const args = ['dev', ...configs.flatMap((c) => ['-c', c]), ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`]), ...extra,
    '--ip', '127.0.0.1', '--port', String(port),
    '--inspector-port', String(port + 1000), '--persist-to', join(scratch, 'state'), '--log-level', 'info'];
  const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_REGISTRY_PATH: join(scratch, 'registry') };
  const child = spawn(wrangler, args, { cwd: repo, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  const exited = new Promise((r) => child.on('exit', r));
  const s = { base: `http://127.0.0.1:${port}`, log: () => log };
  t.after(() => {
    child.kill('SIGTERM');
    return exited;
  });
  for (let i = 0; i < 120 && !/Ready on/.test(log); i++) await new Promise((r) => setTimeout(r, 500));
  if (!/Ready on/.test(log)) throw new Error(`wrangler dev did not start:\n${log}`);
  return s;
}
