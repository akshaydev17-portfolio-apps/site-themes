# 6. The cooldown's `default-days: 3` is written out

Status: Accepted
Date: 2026-12-29

Amends decision 2 of ADR 0005.

## Context

ADR 0005 added a `cooldown:` block holding only `exclude:` and said, as decision 2, that with
no `default-days` every other action keeps Dependabot's default wait of 3 days. It listed that
case under "Not shown": the options reference marks `default-days` optional and does not speak
of a block that has `exclude` alone.

What was seen in the first "Dependabot Updates" run after that merge, run 52488442383 of this
repo (started 2026-12-29 09:10:58 UTC, on commit `d13d07d`, read with
`gh run view 52488442383 --log`):

The job definition line, at 09:11:33, ends:

```
"repo-private":false,"cooldown":{"default-days":0,"semver-major-days":0,"semver-minor-days":0,"semver-patch-days":0,"include":[],"exclude":["akshaydev17-portfolio-apps/my-skills-package"]},"multi-ecosystem-update":false,"exclude-paths":null,"runner-type":"actions"}}
```

For `actions/checkout`, and the same for `actions/setup-node`:

```
Checking if actions/checkout 7 needs updating
Available release version/ref is 7
Initializing cooldown filter
Days since release : 164 (cooldown days 0)
...
Latest version is 7
No update needed for actions/checkout 7
```

The log has 270 lines with "cooldown days 0" and none with "cooldown days 3". The two runs
before the merge, with no `cooldown` block in the file, logged "cooldown days 3" (ADR 0005).

So a `cooldown` block without `default-days` reaches the updater as a wait of 0 days for every
action, not as the 3-day default. The reference's sentence "If not specified, Dependabot
applies a default cooldown of 3 days" did not hold for this file.

Nothing was upgraded early by it: both other actions were already at their newest version, 7,
and the youngest release the log lists is 164 days old for `actions/checkout` and 27 days old
for `actions/setup-node`. The same run did what ADR 0005 was for, and opened the
tool's pull request:

```
Updating akshaydev17-portfolio-apps/my-skills-package from 1.0.0 to 2.0.0
| created | akshaydev17-portfolio-apps/my-skills-package ( from 1.0.0 to 2.0.0 ) |
```

The dry-run in ADR 0005 could not have caught this. It put `exclude` straight into the
updater's job, not through GitHub's reading of the file, and the other actions' tags were far
older than 3 days, so a wait of 0 and a wait of 3 gave the same result.

## Decision

1. **The `cooldown:` block gets `default-days: 3`**, next to the unchanged `exclude:`. The
   number is the wait the owner decided every other action keeps (ADR 0005); it is written out
   because leaving it out was seen to mean 0.
2. **`exclude`, the schedule and the group are unchanged.**
3. **No `uses:` line and no pull request is touched.** The tool's pull request stays as
   Dependabot made it.
4. **No repository setting is changed by hand.** The file is the whole change.

## Consequences

- If GitHub passes the number on as written, a new version of `actions/checkout`,
  `actions/setup-node` or any action added later joins the grouped pull request no sooner than
  3 days after its release, and the tool stays excluded from the wait.
- Between the merge of ADR 0005's change and the merge of this one, no action here has a wait.

## Not shown

- Any Dependabot run on GitHub with this file. Dependabot reads the file on `main`, so nothing
  can be observed before the merge. The proof is the job definition line of the first run after
  the merge: it should read `"cooldown":{"default-days":3,` and still list the tool under
  `"exclude"`, and the lines for the other actions should read "(cooldown days 3)".
- That the wait then holds back a real release. That needs a release of `actions/checkout` or
  `actions/setup-node` less than 3 days old on the day of a run.
- That the tool stays excluded once `default-days` is set. The two options are documented as
  independent, and `exclude` reached the job unchanged in run 52488442383; the pair was not
  seen together on GitHub.
- Why a block without `default-days` becomes 0. Only the result was observed; whether it is
  intended is not known, and it may change.

## Alternatives considered

- **Leave the file as it is**: every action is proposed on the day of its release. That is
  `default-days: 0` in effect, which ADR 0005 considered and did not choose.
- **Remove the `cooldown:` block**: brings the 3-day wait back for every action, the tool
  included, which undoes ADR 0005.
