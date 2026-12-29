# 5. The tool is excluded from Dependabot's 3-day cooldown; other actions keep it

Status: Accepted
Date: 2026-12-29

Amends decision 2 of ADR 0002 and the first consequence about the tool in ADR 0004. Amended by
ADR 0006: decision 2 below did not hold, and `default-days: 3` is now written in the file.

## Context

ADR 0002 and ADR 0004 expect a new version of the `portfolio-app` tool's actions
(`akshaydev17-portfolio-apps/my-skills-package`) to be proposed here within a day of its
release. That did not happen for `v2.0.0`.

What was seen, in the two "Dependabot Updates" runs of this repo started on 2026-12-29 at
08:45 UTC (runs 52484426014 and 52484432220), about 15 minutes after the `v2.0.0` tag was
made:

```
Available release version/ref is 2.0.0
Days since release : 0 (cooldown days 3)
All versions are in cooldown period, returning current version
Latest version is 1.0.0
No update needed for akshaydev17-portfolio-apps/my-skills-package 1.0.0
```

Dependabot found `v2.0.0` and set it aside because the tag was less than 3 days old. In the
same runs `actions/checkout` and `actions/setup-node`, whose tags were older, were offered
4 to 7.

GitHub's Dependabot options reference
(<https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference>,
read on 2026-12-29) says of the `cooldown` option:

- "Apply a default cooldown period of 3 days to version updates, even when `cooldown` is not
  configured." The wait does not apply to security updates.
- `default-days`: "If not specified, Dependabot applies a default cooldown of 3 days."
- `exclude`: "List of dependencies excluded from cooldown (up to 150 items). Supports
  wildcards (`*`)." A dependency on the exclude list is "excluded from cooldown and will be
  updated immediately."
- For GitHub Actions only `default-days` is supported, not the per-semver-level days.

A local dry-run with Dependabot's own updater (Dependabot CLI v1.99.0, the updater image the
real runs used, this repo at commit `9e7d9b5`, nothing created anywhere) gave:

| Cooldown in the job | Result for the tool | Result for the other actions |
|---|---|---|
| none, as in the real runs | "All versions are in cooldown period", no update | offered 4 to 7 |
| `exclude: [akshaydev17-portfolio-apps/my-skills-package]` | offered 1.0.0 to 2.0.0 | offered 4 to 7 |

The owner's decision: Dependabot opens the upgrade pull request when a new tool version is
released, without the 3-day wait. The wait guards against a bad release from a stranger; the
tool's versions are cut by the owner, and each upgrade still goes through this repo's pre-prod
and the owner's release word. Every other action keeps the wait.

## Decision

1. **The `github-actions` entry gets `cooldown:` with `exclude:` naming
   `akshaydev17-portfolio-apps/my-skills-package`.** A new tool version is proposed by the next
   daily check after it is cut.
2. **No `default-days` is set**, so every other action keeps Dependabot's default wait of
   3 days.
   *Amended by ADR 0006 on 2026-12-29: wrong as merged. The first run with this file gave the
   job `"default-days":0` and logged "cooldown days 0" for the other actions. The file now
   sets `default-days: 3`.*
3. **The name is `owner/repo`, with no path and no wildcard.** It is the name Dependabot's logs
   print for the tool's four actions and the name the dry-run excluded.
4. **The schedule and the group of ADR 0004 are unchanged.**
5. **No `uses:` line changes here.** The move to `v2.0.0` arrives as Dependabot's own pull
   request.
6. **No repository setting is changed by hand.** The file is the whole change.

## Consequences

- A new tool version is proposed within a day of its release, as ADR 0002 and ADR 0004 already
  said. A bad tool release is also proposed within a day; it is caught by this repo's CI, the
  review of the pull request, pre-prod and the release word, not by a wait.
- A new version of `actions/checkout`, `actions/setup-node` or any action added later joins
  the grouped pull request no sooner than 3 days after its release.
  *Not true of the file as merged here; see ADR 0006.*
- Without this change `v2.0.0` would be proposed by the first daily run after
  2027-01-01 08:30:42 UTC, when its tag is 3 days old.

## Not shown

- Any Dependabot run on GitHub with this file. Dependabot reads the file on `main`, so nothing
  can be observed before the merge. The run after the merge is the proof: it should open a pull
  request that moves all five `uses:` lines from `@v1.0.0` to `@v2.0.0`.
  *Since then (ADR 0006): run 52488442383 opened that pull request.*
- That GitHub turns `cooldown.exclude` in this file into the job setting the dry-run used. The
  dry-run put the setting straight into the updater's job; the reference describes the option
  but was not seen at work on GitHub.
- The form of the name. The reference does not give the form of a dependency name for GitHub
  Actions and shows no `cooldown` example. `owner/repo` comes from the logs and the dry-run.
- That `cooldown` with `exclude` alone is accepted. The reference marks `default-days` optional
  and does not speak of this case; the file passes the SchemaStore schema for `dependabot.yml`.
  *Answered in ADR 0006: it is accepted, and it sets the wait to 0 days for every action.*

## Alternatives considered

- **No change**: every tool version, fixes included, waits 3 days. Not chosen: the wait buys
  nothing for a tool the owner releases.
- **`cooldown:` with `default-days: 0`**: also removes the wait for `actions/checkout` and every
  other third-party action, which is what the default protects.
- **Back-dated or lightweight tags in the tool repo, or a GitHub Release per tag**: the first
  falsifies the release date to get round a safety delay; the second does not help, because
  Dependabot dates a version by its git tag.
