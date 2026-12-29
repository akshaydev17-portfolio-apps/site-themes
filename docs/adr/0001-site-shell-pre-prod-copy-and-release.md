# 1. site-shell gets a pre-prod copy; a merge deploys there only; a release promotes the commit

Status: Accepted
Date: 2026-12-28

## Context

Every app on `akshayprabhakant.com` deployed to the live site straight from `main`. There was
no hosted place to look at a change first. The owner approved one pre-prod pattern for all of
them on 2026-12-28:

- one hostname, `preprod.akshayprabhakant.com`, with the same paths as the live site;
- one Cloudflare Access app covering that whole hostname ("preprod (all apps)", created the
  same day, owner-only), so nothing deployed there is public;
- a merge deploys to pre-prod only, and a release promotes the exact commit to the live site;
- the order: sign-in app, then the hostname, then the first deploy.

The shared parts (the names, the config check, the access check, the release gate) live in the
`portfolio-app` tool in `akshaydev17-portfolio-apps/my-skills-package` and reach a workflow as
actions at one exact version, `@v1.0.0` (ADR 0002).

This repo's part comes first, because every app's Worker binds site-shell and a binding needs
its target to exist: the pre-prod shell must be there before any app joins. It is also the
Worker that holds the hostname. Until now a merge here changed every page of every live app at
once, with no hosted look before it.

Two facts shape the config. Wrangler copies `routes`, `workers_dev`, `preview_urls` and
`triggers` from the top level into an environment that does not state them, and copies no var.
And this repo has other tracked `wrangler.jsonc` files, the test harness's, which are never
deployed.

## Decision

1. **The pre-prod copy is `env.preprod` of `shell/wrangler.jsonc`.** Wrangler names its Worker
   `site-shell-preprod`. It states its own `routes`, `workers_dev: false`, `preview_urls: false`,
   `triggers` and vars, so nothing comes from the live Worker by inheritance.
2. **It holds the whole pre-prod hostname as a Custom Domain and has no other route.** Cloudflare
   makes the DNS record and the certificate. Every path there that no app's route claims lands
   on it: `/` is the homepage, `/_site/…` its shared files, anything else a `404`. No route is
   added on the live host, and no route of any app is changed.
3. **One var, `PREPROD_HOST`, makes it the pre-prod copy.** With it set, the homepage is served
   on that host instead of `HOME_ORIGIN`'s, and every composed page carries a PRE-PROD ribbon.
   One var does both, so the ribbon cannot be missing in pre-prod or present on the live site.
4. **The ribbon is CSS only.** One `<style>` after the head block compose() already inserts,
   drawn as `html::before`, fixed to the top edge, taking no clicks. No element is added to the
   page, so an app's markup and hydration see nothing new. The build id does not change.
5. **The homepage has no pre-prod copy.** `/` on the pre-prod host is the live homepage, fetched
   from `HOME_ORIGIN` and composed by this copy. That request leaves the pre-prod host, so it
   carries three headers only (`Accept`, `Accept-Language`, `User-Agent`). The cookie and the
   Cloudflare Access headers that pass the sign-in gate, a service token's secret among them,
   never go to the homepage's origin.
6. **A merge to `main` deploys to pre-prod only.** `site-shell.yml` calls `deploy.yml` with
   `preprod` and the merge commit. Pre-prod takes only the commit the run was started on, from
   `main`.
7. **The access check runs before any deploy step.** `portfolio-app check-access` refuses to
   deploy pre-prod unless one Access app guards the whole hostname with the sign-in policy, has
   no Bypass policy, and no other app holds a path there.
8. **`release.yml` promotes a commit to the live Worker, and the gate is inside the deploy.**
   `deploy.yml` runs `portfolio-app release-gate` as a step of the job that deploys `production`:
   the commit is on `main`, GitHub's newest `preprod` deployment of it succeeded, and Cloudflare
   says `site-shell-preprod` is running it now. Then it checks out exactly that commit, builds
   it, deploys it tagged with the sha, and requires Cloudflare to read the sha back.
9. **The shared steps are the tool's actions, and each is given `wrangler: shell/wrangler.jsonc`.**
   Left to find configs by itself, the tool would read the harness's files as Workers of this
   repo. `check-env` also runs in `ci.yml` on every pull request.
10. **The pull-request preview version stays**, as a quick look at the shared files outside
    pre-prod. It is a version of the live Worker that is uploaded and not deployed.
    *Superseded by ADR 0003 on 2026-12-29: no version is uploaded for a pull request.*

## Consequences

- `main` now means "what pre-prod runs". What is live is the last released commit; the Worker
  version's tag is the record, and `portfolio-app status` reads it.
- A shell change is seen under the homepage, and under each app once it joins pre-prod, before
  the live site gets it.
- A merge that breaks pre-prod blocks releases of this repo until it is fixed or reverted. The
  live site is untouched meanwhile.
- A merge that does not touch the shell (the workflow's path filter) does not deploy, so pre-prod
  can be one or more commits behind `main`'s head. The release takes the commit pre-prod runs.
- The newest three builds of the shared files are kept, counted in merges. A release that skips
  three or more builds drops the files of the build that was live, so a page composed in the
  moments before that release loads without the theme picker until it is reloaded. Releasing
  after each shell change avoids it. Nothing here changes the rule.
- GitHub's `production` deployment record names the commit a release was started on (`main`'s
  head), which can be newer than the commit released. Cloudflare's tag is the truth.
- On the pre-prod host the homepage's other files are a `404`: its PDF, `/index.html`,
  `/assets/…`. In the saved homepage fixture the one stylesheet it links there is
  the theme tokens' (by its path), which the composed page already has inline.
- No job outside `deploy.yml` may declare `environment: preprod`. The gate reads GitHub's newest
  `preprod` deployment record for a commit, and any job with that environment makes one.

## Where this differs from the design report, and why

The report is `pf-preprod-pattern/report.md` in the fleet's records. Where it and the repo or
the merged tool disagree, the repo and the tool were followed.

| The report | Here | Why |
|---|---|---|
| `release.yml` runs the gate, then calls `deploy.yml` (5.4) | the gate is a step inside `deploy.yml`'s job, for `production` | `deploy.yml` can also be started by hand. With the gate inside it, no caller reaches the live Worker around the gate. The tool's rule that the gate's job declares `environment: production` holds. |
| `release.yml`'s `sha` defaults to the commit pre-prod is running (5.4) | it defaults to the commit the run is started on; the gate refuses it unless pre-prod is running it | The tool's actions have no outputs, so a workflow cannot ask one for that commit without copying the tool's reading of Cloudflare into this repo. |
| `ci.yml` calls `deploy.yml` on a push to `main` (5.4) | `site-shell.yml` does, with its path filter | It is the repo's existing deploy trigger; `ci.yml` only tests. |
| `check-access` runs for both environments (5.4) | pre-prod only | The live Worker's two paths are public and nothing checks a sign-in layout for them today. The tool's production check takes one app path and refuses `/`. |
| A smoke check on the pre-prod host, skipped without the service token (5.4, step 7) | not built; the run's summary says pages there were not checked | The token `preprod-checks` does not exist yet. Nothing in this change reads `CF_ACCESS_CLIENT_ID` or `CF_ACCESS_CLIENT_SECRET`. |
| The host allowance is one line (4.2, 8.6) | also the short header list of decision 5 | The report does not mention that the homepage request would carry the gate's cookie and headers to another host. |

The task also asked that a deploy be refused "when the host does not send a signed-out request
to the Cloudflare Access login". That is done through the Cloudflare API (`check-access`), not
by requesting the host. A request cannot be the gate: the hostname has no DNS record until the
first deploy attaches the Custom Domain, Cloudflare has answered GitHub's runners with a bare
403 on gated paths, and the tool ships no action for its request-based check
(`portfolio-app verify --env preprod`, which its README says to run from the owner's machine).

## What the tests show, and what only the first real deploy can show

Shown before merging, with no Cloudflare write:

- `portfolio-app check-env` (tool at `v1`) passes this config, and refuses it with `routes`
  taken out of `env.preprod`.
- Wrangler's own reader resolves `env.preprod` to `site-shell-preprod`, the one Custom Domain
  route, both public addresses off, and the three vars; the top level is as it was
  (`test/preprod.test.ts`). `wrangler deploy --dry-run` bundles both.
- In workerd, from the real config with `--env preprod`: `/` on the pre-prod host is the saved
  homepage plus the head block and the ribbon, byte for byte; the gate's cookie and headers do
  not reach the homepage's origin; every other path is a `404`; on any other host `/` is a
  `404`; an app's pre-prod Worker bound to `site-shell-preprod` gets the ribbon. Pages composed
  from the top-level config are byte for byte as before, with no ribbon.
- In headless Chrome, both themes, desktop and phone: the ribbon is drawn, moves no box, and a
  click on it lands on the link under it.
- Read from the account with the deploy token (GET only), 2026-12-28: `check-access --env
  preprod` passes; the live Worker runs the version deployed 2026-12-21 ("main c11959f");
  `site-shell-preprod` is not deployed; the zone has 16 Worker routes, two of them site-shell's.

Not shown, because nothing was deployed and no workflow here has run:

1. Whether the narrow deploy token may attach a Custom Domain. If it may not, the first pre-prod
   deploy fails after uploading the Worker, which then has no address; the owner adds the Custom
   Domain in the dashboard and the deploy is run again.
2. Whether the whole-host Access app covers a Custom Domain made after it. Run
   `portfolio-app verify --env preprod` straight after the first deploy. Until it passes, treat
   the host as possibly open: it would show the live homepage with the ribbon, and the shared
   files. No app should join before it passes.
3. That `site-shell-preprod`, as deployed, has no workers.dev address and no preview URL
   (`GET …/workers/scripts/site-shell-preprod/subdomain`).
4. What `/` looks like there. A Worker on a Custom Domain fetching a routed path of its own zone
   is expected to reach GitHub Pages directly. If the request passes through the live
   site-shell instead, the page arrives composed and gets a second head block; it would still
   work.
5. Whether a GitHub runner can reach the gated host at all. Nothing here needs it.
6. `deploy.yml` and `release.yml` themselves: an environment's secrets inside a called workflow,
   the tool's `check-access`, `verify-deploy` and `release-gate` actions run from another repo,
   and the release path end to end. `check-env` as an action is run by this change's own CI.

## Alternatives considered

- **A second config file for pre-prod** (`wrangler.preprod.jsonc`): rejected by the design.
  Wrangler environments are built in and every command used here takes `--env`.
- **The same two routes on the pre-prod host plus a hand-made DNS record**: rejected by the
  design. No token can write DNS, and the Custom Domain needs no DNS edit.
- **A ribbon element in the page body**: rejected. An element the app did not render can be
  removed or flagged when a React app hydrates. A pseudo-element cannot.
- **Two vars, one for the host and one for the ribbon**: rejected. They could then disagree.
- **Passing the visitor's request headers to the homepage's origin, as the live Worker does**:
  rejected for the pre-prod copy. On that host they hold what passes the sign-in gate.
- **A request to the host as the pre-deploy access gate**: rejected, for the reasons above.
