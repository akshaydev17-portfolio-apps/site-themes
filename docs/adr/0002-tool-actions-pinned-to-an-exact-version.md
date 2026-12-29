# 2. The tool's actions are pinned to an exact version; Dependabot proposes the next one

Status: Accepted
Date: 2026-12-29

## Context

The workflows here run four actions of the `portfolio-app` tool from
`akshaydev17-portfolio-apps/my-skills-package`: `check-env` (in `ci.yml` and `deploy.yml`),
`release-gate`, `check-access` and `verify-deploy` (in `deploy.yml`). Since ADR 0001 they were
named at the moving tag `v1`. A moved tag changes the code that guards a deploy and a
release here with no change in this repo, so nothing goes through pre-prod first.

The owner approved fixed versions for every portfolio app:

- the tool's release workflow cuts an immutable `vX.Y.Z` tag for the actions; nobody tags by hand;
- every app names the exact version, never a moving tag;
- Dependabot opens the upgrade pull request in each app when a new version is cut, and the
  upgrade goes through that app's pre-prod and the owner's release word.

The tool's `RELEASING.md` ("Versions of the portfolio-app actions", "Dependabot") holds the rule
and the Dependabot file each app carries. `v1.0.0` names commit `39c475e`, the commit the moving
`v1` names (both read from the remote on 2026-12-29).

## Decision

1. **Every `uses:` line for the tool's actions names `@v1.0.0`**, the same version on all five
   lines. It is the commit the moving tag named, so no behaviour changes.
2. **`.github/dependabot.yml` turns on the `github-actions` updater**, daily, exactly as the
   tool's `RELEASING.md` gives it.
   *Amended by ADR 0004 on 2026-12-29: still daily, and every action but the tool's is grouped
   into one pull request.*
   *Amended by ADR 0005 on 2026-12-29: the tool is excluded from Dependabot's 3-day cooldown.*
3. **This repo does not move to `v2.0.0` in this change.** That arrives as a Dependabot pull
   request, and what an app needs before it is in the tool's README, "Moving an app from
   version 1 to version 2".
4. **No repository setting is changed by hand.** The file is the whole change.

## Consequences

- The tool's code that runs here changes only by a commit in this repo. Merging that commit
  deploys to pre-prod (when it touches the shell's paths) and a release to live waits for the
  owner's word, as for any other change.
- The updater covers every action in `.github/workflows/`, not the tool's alone. Dependabot will
  also propose newer versions of `actions/checkout` and `actions/setup-node`. Since ADR 0004
  those come in one grouped pull request.
- A pull request from Dependabot runs `ci.yml`, so `check-env` runs at the proposed version
  before the merge. The other three actions run only in a deploy, so a new version of them is
  first run by the pre-prod deploy after the merge.
- A workflow change alone does not match `site-shell.yml`'s path filter unless it is `deploy.yml`
  or `site-shell.yml`. An upgrade that touches `deploy.yml` deploys to pre-prod on merge.
- If Dependabot rewrites only some of the five lines, the pull request is corrected by hand
  before merging: all lines name one version.

## Not shown

- That Dependabot, once it reads this file, opens the pull request for `v2.0.0` and rewrites
  all five lines together. No Dependabot run has happened here.
  *Since then (ADR 0005): the first runs found `v2.0.0` and held it back for the 3-day
  cooldown.*
- `deploy.yml` at `@v1.0.0`: it runs on a merge that touches the shell or on a release, not in a
  pull request. `ci.yml`'s `check-env@v1.0.0` is run by this change's own CI.

## Alternatives considered

- **Stay on the moving `v1`**: rejected by the owner's decision. New tool code would reach the
  deploy and release gates without a change here.
- **Pin a commit sha**: not chosen. The decision is a fixed tag; the tool's workflow never moves
  or deletes one, and a tag reads as a version in a pull request.
- **Move to `v2.0.0` now**: out of scope. A major version may refuse or need more than the last.
