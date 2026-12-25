# 0071. The satellite world gets the same treatment as the campus

- Date: 2026-12-25
- Status: Accepted

## Context
After the campus was relit (ADR 0069) and baked in Blender (ADR 0070), the satellite chapters (night globe,
station, lab module) still used flat toon light. The lab module, where the projects are, read as one grey room.

## Options considered
1. Leave it.
2. Lighting only: occlusion, tone mapping, depth blur, new lamps.
3. Lighting plus a Blender light bake of the lab shell (same pipeline as ADR 0070).

## Decision
Option 3, decided by Farrez ("Perbaiki dulu itu yang satelit, ubah dan perbagus lagi sebagaimana kamu
memperbagus kampus").

## Consequences
- Lab shell (`modul`) is replaced by a baked mesh, `public/assets/dunia/lab.bin` (about 370 KB), on full
  quality only. Lockers, lamps, screens and crew stay live. A failed download keeps the old shell.
- The station and its crew get orbit light (warm sun side, blue shade side, rim glow); the atmosphere glow is wider.
- The globe camera distance stays: the real orbit scale with the GEO ring in frame was an earlier choice.
- Editing the lab shell in `lab3d.js` or `labIsi.js` needs a rebake (`scripts/lab-bake/README.md`).
