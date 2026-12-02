# 0034. Cheap depth and atmosphere layers for the story v5 world

- Date: 2026-12-01
- Status: Accepted. Extends ADR 0020 (toon skin). Does not change object layout. Option 6 (AI textures) superseded by ADR 0041.

## Context

Farrez found the whole world (office, city, map, globe, lab) "terlalu polos, ada yang kurang, entah efek
atau filter atau tekstur". The look-dev sheet (`docs/look-dev/cerita-v5.md`) fixes the budget: phone under
100 draw calls, pixel ratio at most 2, no extra render pass, no tone mapping, no albedo textures. Measured
before this change: 9 to 25 draw calls per scene. The brief carried research on cheap layers (toon ramps,
fog, ink fade as in Sable, vignette and grain, fake contact shadows, glow sprites, fake god rays, dust,
AI-made textures, bloom).

## Options considered

1. **Gradient map per scene** (chosen): 4 steps for office, city and lab, 4 for the night globe, the old 3
   for the map. Zero runtime cost. A coloured ramp is not possible: `MeshToonMaterial` reads only `.r`.
2. **Ink that fades with distance and sky gradient, vignette, grain inside the existing ink composite
   shader** (chosen): no new pass, no new render target. The sky tint is added only where depth is 1, so
   stars stay intact. Grain is static and added after the colour-space conversion, so it also dithers.
3. **Contact shadows from floor-plan data** (chosen): one merged quad mesh under every standing group (20
   footprints). Rejected: screen-space AO like ADR 0017 (a pass), baked AO (every layout change means a rebake).
4. **Glow as one `THREE.Points` with world-size sprites** (chosen). Rejected: one `Sprite` per lamp (N draw
   calls), a fresnel shell per lamp (extra geometry), full bloom (needs a HalfFloat `EffectComposer`;
   belongs to the lab HUD session). Normal blending, not additive: additive on a cream day scene is invisible.
5. **Window rays and 220 dust motes only in the "kebiasaan" scene** (chosen): at most three atmosphere
   layers per scene (fog, light, particles). Dust animates in the vertex shader; the scene is redrawn every
   frame only there, and not at all with reduced motion or paused motion.
6. **AI textures (Flow or Gemini) as a 10 to 20% layer** (deferred). The world is one merged mesh per
   material with vertex colour and no uniform UV density, and the sheet says no albedo texture. A decal
   (poster, label) is possible later through `PROVENANCE.md`. Flow credits used: 0 of the 20 allowed.

## Decision

Options 1 to 5, deferring 6. Direction decided by Farrez in the brief (the research list and the budget);
the details (values, which scenes) were drafted by the agent from his words and not yet corrected by him.
One switch, `kualitas` (`penuh`, `hemat`, `mati`), turns every layer off; `hemat` is picked on weak phones,
`?kualitas=` is read only in test mode.

## Consequences

- Draw calls: see the table in `docs/look-dev/cerita-v5.md`; the worst scene stays far below 100.
- Found on the way: `THREE.Color.sub` clamps negative results to 0, so a sky darker than the background in
  one channel never got darker; and the world had a 7 cm seam between floor and wall that showed the
  background (now tinted by the sky and drawn with plain ink). The ink-pass hid `tanpaTepi` objects and
  then forced them visible; it now restores their previous visibility.
- The diagonal hatch Farrez saw under the dark window mullions was z-fighting, not shadow acne: the mullion
  and the facade wall were both 0.3 m deep at the same centre, so their faces were coplanar at y 0.4 to 0.9.
  The mullion is now 0.32 m deep and a test (`dunia-polish`) rejects coplanar overlapping boxes. Shadow bias
  was not touched.
- Revisit if Farrez finds the rays or grain distracting on a real phone (turn `sinar` or `butir` off in
  `tentukanKualitas`), or when a decal pipeline for AI textures exists.
