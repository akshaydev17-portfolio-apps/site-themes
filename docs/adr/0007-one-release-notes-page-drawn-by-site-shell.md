# 7. One release-notes page, drawn by site-shell

Status: Accepted
Date: 2026-12-30

## Context

The election atlas and the quiz app each have a release-notes page. They shared the data: which
lines, grouped how and headed how, from `releaseNoteBlocks()` in the portfolio-app tool's
provider file, which each app vendors. Each drew its own page around it, so the two differed in
header, width, title size, body type, the look of the version line and the footer. The owner's
rule is one common pattern across the apps under akshayprabhakant.com, with specialities only if
needed.

Every app's pages already go through site-shell at run time. No app renders through the tool: it
is CI actions, a CLI and a file copied into each app.

## Decision

1. **site-shell renders the whole page**, by a new method on its Service Binding,
   `releaseNotes(data, { app, path, icon, live })` (README, "Release notes"). An app supplies
   its route, its notes as the tool's blocks and, if it likes, its favicon and the version it
   is running.
2. **The page has a look of its own**, which no app had before: it keeps the theme's page and
   text colours and adds its own bands and type. The owner chose it from drawn alternatives. It
   is self-contained in one file, as a first trial for a later rework of the themes. No app gets
   a variant.
3. **The page is composed by `compose()`'s own code**, so the theme, the site row, the trail and
   the pre-prod ribbon are those of every other page.
4. **Release notes are only ever drawn by this method**, in the apps that have the page now and
   in every app that gets one.
5. **When the call fails, the app answers a bare list** with no CSS.
6. **The method's arguments only grow.** They are a contract between repositories.
7. **"Live" is drawn only from what the app says it is running.** Without it, and on pre-prod,
   nothing is marked. The newest note is not evidence: a rollback need not touch the notes.

## Consequences

- A change to the page's look is one pull request here and one site-shell release. No app changes.
- The atlas and the quiz each move onto the method in their own repository; until one does, its
  page is its own.
- site-shell must be released before an app's release that calls the method.
- A public page's look now depends on site-shell: without it the page is a bare list.
- A change to the headings or the grouping is the tool's and still goes to every app.
- Five font files are served by site-shell for this page, and are part of the build id.
- No page shows "Live" until the tool's reader and each app supply the running version.

## Alternatives considered

- **The atlas's page as it was:** the smallest change, but it would have fixed one app's look on
  every app without anyone having chosen it.

- **A template in the portfolio-app tool:** a tool release, a re-copied file and a release in
  every app for each change of look.
- **A template in the site-themes package:** a pinned tag in each app, with the same spread.
- **Only a slot for the list, filled by `compose()`:** header, footer, width, title and font
  would stay with each app, and those are most of the difference.
- **A 503 instead of the bare list:** less code in each app, but a public page would go down with
  site-shell.
