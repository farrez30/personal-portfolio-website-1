# 0056. The CD-rack archive (/arsip/cd) is ported to Svelte too

- Date: 2026-12-03
- Status: Accepted

## Context
`/arsip/cd` keeps the previous version of the site, the CD-rack world (ADR 0026 moved it there). It runs on
`components/dunia/` (5,015 lines) and `components/imersif/` (7,145 lines); the same code also drives the curtain
script on every page. Board D9.

## Options considered
1. Keep the old Next.js deployment as the archive and link to it (8/10, the agent's recommendation).
2. Port it to Svelte too (3/10).
3. Drop it (5/10).

## Decision (decided by: Farrez)
Option 2. The agent's assessment (3/10: about 12k lines for a page that is no longer edited) is recorded here.

## Reasoning
Drafted by the agent from Farrez's choice, not corrected: "The archive is part of the site, so it lives on the
same stack and nothing is left on Next.js."

## Consequences
- The archive is its own slice after the Immersive slice; the old project still serves `/arsip/cd` until it is
  ported, so it does not block the cut-over.
- Most of `components/dunia/` and `components/imersif/` are plain modules too; only the React wrappers and the
  Motion use in CeritaKerja are rewritten (same approach as ADR 0054).
- After the port the old Next project can be retired once the rollback window ends.
- Revisit if the port grows past its estimate; then fall back to option 1.
