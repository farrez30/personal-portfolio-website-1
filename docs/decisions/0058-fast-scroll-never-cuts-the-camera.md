# 0058. Fast or interrupted scroll never cuts the camera

- Date: 2026-12-02
- Status: Accepted (extends the chain in PR #156 and the handoffs in 0037)

## Context
Farrez: scrolling or swiping fast, up or down, "skips the animation and suddenly I am in another scene".
Measured with `scripts/ukur-gulir-cepat.mjs` (scroll simulated on a frozen world clock, one step per 50 ms,
camera pose and view direction recorded per step; a "cut" is a step without blend where the stage changes
without crossfade, or the view direction or position jumps):
- Cause: `keAnchor` cut (`dur = 0`) whenever a new anchor arrived while a move was still running and the
  step crossed a handoff (door, map, globe, satellite) or the running move was itself a handoff. The chain of
  PR #156 only covered jumps over more than one anchor from rest.
- It does not need a fast flick. At one second per anchor (normal reading pace) the crane (1.8 s) is
  interrupted by the door, and the map handoff (2.6 s) by the globe: the camera jumped from 3.4 km above the
  city straight to the globe, and from the crane into the city. Before: 9 cuts in 6 of 9 scenarios, forward
  and backward (slow, medium, flick, back-and-forth, interrupted in the building and at a handoff).

## Options considered
1. Raise the durations only. Does not touch the cause, and makes the tail longer.
2. Teleport less: keep the cut but fade through the haze. Still a cut of the camera, and the fade hides the
   story instead of showing the move.
3. **Never cut; a new anchor only extends the queue (chosen).** The running move finishes (sped up), the
   anchors in between are travelled one by one, and every ruas shortens as the queue grows.

## Decision
Decided by Farrez's brief (smooth, faster with a faster scroll, never a jump); reasoning drafted by the agent
from his words, not corrected.
- `rencanaPindah` (naskah.js) is the single place that decides cut, reverse, chain, straight blend or plain
  blend. Cut only for reduced motion and anchors without a pose. A new anchor during a handoff or during a
  chain always chains; back to the origin of a one-step move reverses along the same path, also inside a chain.
- `skalaTekanan(sisa)`: duration factor `1 / (1 + 0.5 (sisa - 1))`, floor 0.35. `durasiRuas(dari, ke, sisa)` =
  `d * 0.45 * skalaTekanan`, clamped to 0.3 s to 1.2 s (was 0.35 s). The move already running is finished faster by the same factor, computed from its base duration
  (`penuh0`), not from its remaining time, so crossing several anchors does not compound the speed-up. The queue length is the measure of how much faster the scroll
  is than the camera, so no scroll velocity needs to be measured or tuned per device.
- The in-flight reverse duration uses the real duration of the ruas (`blend.dur / (1 - e0)`), not the
  nominal one, so a compressed ruas reverses at its own pace.

## Consequences
- After: 0 cuts in all nine scenarios on desktop and phone. A full-story flick (0.9 s) now plays for about
  4.5 s, and 12.8 s of slow scrolling no longer jumps. Peak turn per 50 ms is unchanged (86 degrees, the
  tablet cut of 0035).
- A hard backward flick from the satellite lab used to finish in 1.9 s because it cut; it now takes about
  5 s. This is the price of not cutting. Revisit if it feels long: lower `RUAS_MIN` or `TEKANAN_LANTAI`
  (peak angular speed grows as 1 / duration; 0035 limits apply).
- Locked by `tests/stasiun-naskah.test.mjs` (decision table over every anchor pair and interrupted state,
  proven red by restoring the old branch). The Chrome measurement is not part of `npm test`.
- Text cards still follow the scroll position, not the camera, so during a long chain a card can be ahead of
  the picture. Not changed here.
