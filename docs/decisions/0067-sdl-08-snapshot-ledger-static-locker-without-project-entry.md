# 0067. SDL-08 snapshot-ledger: a static explainer locker, no project entry

- Date: 2026-12-08
- Status: Accepted

## Context
snapshot-ledger (public repo farrez30/snapshot-ledger) is a small Python library and CLI for
immutable, versioned data releases with replayable run manifests. Farrez asked on 8 Dec 2026 for
it to become a locker in the System Design Lab hub ("Diagram dan SDL-02"; the number in use was
SDL-08, SDL-02 being payments). Its walkthrough page is a single static HTML file, served from
GitHub Pages at farrez30.github.io/snapshot-ledger.

## Options considered
1. A live zone like SDL-01 to SDL-07: a separate deployment plus rewrites. Nothing here needs a
   server, so it would add a moving part for one static page.
2. **A static explainer in `public/lab/penjelas/`, the same format as SDL-01 to SDL-07's explainers,
   copied from the repo's page with an EN/ID switch.**
3. Link straight out to GitHub Pages. No copy to keep in sync, but the hub card would leave the
   site and lose the language and theme of the portfolio.

Whether to add an entry in `content/proyek.js`: a project entry needs an illustration, screenshots
and an architecture block, and the repo itself (README, tests, mutation script) is the write-up.

## Decision
Option 2, with `proyek: null` so the locker shows no "Project notes" link. Decided by Farrez:
"Diagram dan SDL-02 / lanjutkan sampai tuntas" (the locker itself); the static-file and no-project
choices are drafted by the agent from that and not corrected by Farrez.

## Consequences
- `ZONA["snapshot-ledger"]` exists only to satisfy the `https` check and to record where the source
  page lives. `aturanZona()` skips zones with no live pages, so no rewrite or redirect is added.
- `tests/lab.test.mjs` accepts `proyek: null` and checks that SDL-08 adds no rewrite or redirect.
- The copied page has to be refreshed by hand when the repo's page changes
  (`docs/index.html` there, `public/lab/penjelas/sdl-08-snapshot-ledger.html` here). Revisit if it
  drifts, by making the hub card link to the Pages URL instead.
