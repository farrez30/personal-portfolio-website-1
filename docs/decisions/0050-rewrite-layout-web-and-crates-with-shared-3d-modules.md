# 0050. Rewrite layout: `web/` and `crates/` in this repo, 3D modules shared by path

- Date: 2026-12-03
- Status: Accepted

## Context
ADR 0047 rewrites the site to SvelteKit and Rust. Three sessions were still editing the 3D world in
`components/stasiun/` on 3 Dec 2026. Of its 31 files, 28 import only `three`, each other and plain data in
`content/`; only DuniaV5, KartuBabak and ModulLab use React (counted on master b362aef). Board:
`_referensi/portofolio-arah/tulis-ulang/`, decision D1.

## Options considered
1. Same repo, new `web/` (SvelteKit) and `crates/` (Rust) folders beside the Next app; the Svelte host imports
   the 28 plain modules by path until cut-over (8/10).
2. Freeze all 3D work, port, then reopen (6/10): simple, but stops world work for weeks.
3. A new repo (5/10): clean, but the modules are copied and synced by hand and history is lost.

## Decision (decided by: Farrez)
Option 1.

## Reasoning
Drafted by the agent from Farrez's choice on the board, not corrected: "The 3D work keeps going while the new
site is built around it, and both sites show the same world until the switch."

## Consequences
- A second Vercel project builds from root `web/`; the Next app stays at the repo root until cut-over.
- Rule while both exist: no React, Next or `@/` alias imports in `components/stasiun/*.js`, `components/pembuka/`
  plain modules or `components/musik/` plain modules; a test enforces it.
- Changes to the three React wrappers are made in both the React and the Svelte version until cut-over.
- At cut-over (ADR 0055) the shared folders move into `web/` in one commit after open 3D branches merge.
- Revisit if 3D work starts changing wrappers more than modules.
