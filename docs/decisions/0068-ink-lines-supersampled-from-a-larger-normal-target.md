# 0068. Ink lines are supersampled from a larger normal target

Date: 9 Dec 2026. Status: Proposed (the agent's choice while fixing the report "bridge and river look jagged", not yet weighed by Farrez).

## Context

The 3D world draws its ink lines in the screen-space edge pass (`adegan.js`, `quad`): depth and normal differences against
eight neighbours at 1.5 px. The colour pass is MSAA, but the normal and depth target (`rtNormal`) was screen-sized with no
anti-aliasing, so every ink line was a hard 3 px staircase. A close crop of the campus bridge (4x, 9 Dec 2026) shows blocky
steps along every rail and bank, and thin geometry (rail 0.06 m, post 0.08 m) collapses into a black ladder.

Separate geometry causes were fixed in the same change and are not part of this decision: the canal water was rotated 2 m
boxes (corners poked out at every joint: black specks and dashes in the water), the banks were 1 m boxes stepping along the
curve, and the city river was one quad per 20 m segment without miter joins (wedge gaps showed light lines across the water).

## Options considered

1. **Supersample the edge test** (chosen): `rtNormal` is `SS_TINTA` times the screen size (2 desktop, 1.5 phone, 1 weak phone),
   nearest filtering. The shader tests each pixel coarsely; only pixels near a line take four sub-pixel samples and average
   them, which gives five coverage levels on a line edge. No new pass.
2. FXAA or SMAA on the final image. One extra full-screen pass and a render target; it also softens texture detail and the film
   grain, and a header comment of `dunia.js` promises "no new render pass".
3. MSAA on `rtNormal`. Normals average at edges, but the depth texture resolves to one sample, so silhouette lines stay binary.
4. Inverted-hull outlines drawn as geometry in the MSAA colour pass. Clean anti-aliasing, but it replaces the ink pipeline and the
   look tuned in `docs/look-dev/cerita-v5.md`.

## Decision

Option 1. Weak phones (`hpLemah`) keep the old 1x path (`aa` uniform 0).

## Consequences

- Cost: the normal pass fills 4x (desktop) or 2.25x (phone) pixels with a trivial material; the edge shader adds four extra
  evaluations only on pixels within about two pixels of a line. Measured numbers are in the PR.
- `rtNormal` memory: about 29 MB at 1192x760 on desktop (RGBA8 + 32-bit depth).
- Revisit if a mid-range phone drops below 30 fps in the edge pass: lower `SS_TINTA` for `hp` to 1.25, or turn `aa` off by quality.
- The pixel test `scripts/uji-artefak.mjs` fails if the sub-pixel loop stops working (smoothness ratio under 1.3x).
