# 3. No preview version is uploaded for a pull request; the look is checked on pre-prod

Status: Accepted
Date: 2026-12-29

Supersedes decision 10 of ADR 0001.

## Context

`site-shell.yml` had a `preview` job. On a pull request from this repository that touched the
shell it ran `wrangler versions upload` with a per-PR alias, smoke-tested the uploaded version at
its own Version URL and commented that URL on the pull request. The version belonged to the live
Worker, so the job declared `environment: production` to read the deploy secrets.

The `production` environment now lets only `main` deploy. That rule was set on purpose: a branch
other than `main` gets no deploy secret. With it, GitHub rejects the `preview` job before its
first step ("Branch refs/pull/16/merge is not allowed to deploy to production"), so every pull
request that touches the shell's paths showed a failed check.

Pre-prod (ADR 0001) gives the same look after a merge, on the real hostname, with the homepage
and behind the sign-in gate, none of which a preview version had.

## Decision

1. **The `preview` job is removed**, with the steps only it had: the upload, the smoke test of
   the uploaded version and the comment on the pull request.
2. **The `fork` job is removed.** It existed only to say that a fork's pull request gets no
   upload.
3. **`site-shell.yml` no longer runs on a pull request.** Its one job, `preprod`, runs on a push
   to `main`, unchanged.
4. **No environment, token or setting is added to keep a per-PR upload.**
5. **The look of a change is checked on pre-prod after the merge**, before a release.

## Consequences

- A pull request is checked by `ci.yml` alone: build, tests, the committed-build check, the
  harness in local workerd, headless Chrome, `check-env`, and a `wrangler deploy --dry-run` bundle
  for both environments. None of it needs a Cloudflare account. The removed job's build, test
  and stale-build steps repeated what `ci.yml` does.
- Nothing runs a pull request's Worker on Cloudflare before the merge. A fault that only
  Cloudflare shows is first seen on pre-prod, where it blocks releases until fixed or reverted
  and does not touch the live site.
- A merge and a release are as before. `deploy.yml`, `release.yml`, `scripts/smoke.sh` and the
  variable `WORKERS_DEV_SUBDOMAIN` are still used by the deploy; `site-shell.yml`'s path filter
  for a push is unchanged.
- `preview_urls` stays `true` for the live Worker in `shell/wrangler.jsonc`. Turning it off is a
  change to the live Worker's config and is not part of this decision. Preview versions
  uploaded for earlier pull requests stay in the account until Cloudflare drops them.

## Alternatives considered

- **Let pull-request branches use the `production` environment again**: rejected. The rule that
  closed it is deliberate.
- **A third environment, or a second token, for previews**: rejected by the owner's decision.
  Pre-prod already gives the look.
- **Keep the job and let it skip quietly**: rejected. A job that can never upload is a promise
  the repo does not keep.
