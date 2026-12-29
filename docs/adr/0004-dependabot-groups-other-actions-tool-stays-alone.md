# 4. Dependabot groups every action but the tool's into one pull request; the tool's stays alone

Status: Accepted
Date: 2026-12-29

Amends decision 2 of ADR 0002. Amended by ADR 0005: "within a day of its release" below holds
only because ADR 0005 excludes the tool from Dependabot's 3-day cooldown.

## Context

ADR 0002 turned on the `github-actions` updater, daily, for every action in
`.github/workflows/`. It opens one pull request for each action that has a newer version, so
upgrades of `actions/checkout`, `actions/setup-node` and any action added later arrive one by
one.

The owner's decision:

- Dependabot stays on for all actions here, not only the `portfolio-app` tool's. An upgrade of
  `actions/checkout` or `actions/setup-node` is maintenance and security work.
- Upgrades of actions other than the tool's come grouped, one pull request a week, so they do
  not pile up.
- An upgrade of the tool's actions (`akshaydev17-portfolio-apps/my-skills-package`) stays its
  own pull request, opened when a new tool version is released.

GitHub's Dependabot options reference
(<https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference>,
read on 2026-12-29) does not let one file say "weekly for the group, daily for the tool":

- `schedule` belongs to an `updates` entry. The `groups` option has `patterns`,
  `exclude-patterns`, `applies-to`, `dependency-type` and `update-types`, and no schedule.
- Two entries for one ecosystem on one branch must not overlap: "you must ensure that all values
  are unique and there is no overlap in directories defined". For `github-actions` the directory
  is `/`, which means `.github/workflows`, so there is one entry.
- `multi-ecosystem-groups` have their own schedule, but they join several ecosystems into one
  pull request; they do not split one ecosystem in two.

So one of the two schedules has to give way.

## Decision

1. **One `github-actions` entry, checked daily**, as before.
2. **A group named `actions` takes every action except the tool's**: `patterns: ["*"]` with
   `exclude-patterns: ["akshaydev17-portfolio-apps/my-skills-package*"]`. Their upgrades arrive
   in one pull request. The reference: a dependency that matches both a pattern and an
   exclude-pattern is excluded from the group.
3. **The tool's actions are in no group**, so a new tool version is its own pull request, looked
   for every day. The reference: "Any outdated dependencies that do not match a rule are updated
   in individual pull requests."
4. **The daily check is kept and the weekly limit is given up.** The grouped pull request can be
   opened or refreshed on any day, not at most once a week.
5. **No repository setting is changed by hand.** The file is the whole change.

## Consequences

- Upgrades of the other actions do not pile up: they share one pull request. This repo uses two
  such actions today, and each has a new major version a few times a year, so more than one
  grouped pull request in a week is unlikely, but nothing in the file prevents it.
- A new tool version is proposed within a day of its release, in a pull request that holds
  nothing else. ADR 0002's rule still holds: all five lines name one version.
- Every merged upgrade reaches pre-prod only and goes live with the next release, as any other
  change.
- An action added to a workflow later joins the group without a change to the file.

## Not shown

- Any Dependabot run with this file. Dependabot reads the file on `main`, so nothing can be
  observed before the merge. The file is checked against the SchemaStore schema for
  `dependabot.yml` only.
- That the name Dependabot matches for `owner/repo/actions/<name>@vX.Y.Z` is `owner/repo`. The
  reference does not say. The exclude-pattern ends in `*` so it matches with or without the path.
- That Dependabot keeps one open pull request for the group and refreshes it rather than opening
  a second one. This is how grouped updates are described to behave; it is not quoted from the
  reference.
- Why Dependabot reports the tool's latest version as `1.0.0` although `v2.0.0` exists. That is
  looked into separately and this change does not touch it. *Answered in ADR 0005: the
  cooldown.*

## Alternatives considered

- **One entry, weekly**: the group would come at most once a week, but a new tool version would
  wait up to seven days. Not chosen: the tool's actions guard the deploy and the release, and
  the grouped pull request already stops the pile-up.
- **Two entries, `directory: /` and `directory: /.github/workflows`, one weekly with the tool
  ignored and one daily that allows only the tool**: it would give both schedules. Not chosen:
  the two directories are the same files, which the reference forbids, and it could not be
  tried before the merge.
