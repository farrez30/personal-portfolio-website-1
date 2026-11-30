# 0035. Measure camera motion per frame, then fix what the numbers show

Date: 2026-12-01. Status: Accepted. Decided by: Farrez ("Ya, A lalu B").

## Context
The owner found the camera moves, rotations and transitions "weird". There was no number for any of it.
`tests/ukur-kamera.mjs` now samples every one of the 22 transitions (11 moves, wide and tall) 240 times,
computes the camera orientation as the renderer does, and reports peak angular speed, peak angular
acceleration and the largest jump between two frames. Layers of a stage hand-over (main pose plus
`silang`) are measured as separate series, because the switch from one layer to the next is invisible.

## What the first measurement found (deg per frame / deg per second)
- Tablet transition: 28 deg per frame and 5,600 deg/s on the approach, from `lookAt` with the world up
  when the camera looks straight down at the tablet lying on the desk.
- Note flight ("ikut"): 27 deg in one frame; the chase camera swung through the point right above the note.
- Orbit around the scale: 22 deg in one frame, peak 4,900 deg/s; whip pan 1,000 deg/s with no blur.
- The "jumps" of the map, globe and satellite hand-overs (15, 171, 43 deg) were layer switches, not motion.

## Options considered
1. Raise durations only. Cheap, but does not touch the twist near vertical.
2. Stabilise the camera up vector from the previous frame everywhere. Rejected: crane and the map
   hand-over deliberately use yaw as the image's "up", and it made orbit and crane worse (75 and 53 deg).
3. Fix each path at its cause and gate it with numbers (chosen).

## Decision
- `naikPose`: a pose may carry `naik` (+`naikBobot`); the tablet cut uses each tablet's own up, so both
  screens look the same and upright. No other path uses it.
- Note flight: the chase camera accompanies from the side, on the side it started, at a smoothly changing
  offset, instead of travelling in a straight line past the note.
- Orbit: the horizontal radius opens up in the middle (`ORBIT_BUKA`), 1.1 s to 1.6 s; whip 0.6 s to 0.8 s.
- `tests/stasiun-kamera.test.mjs`: no transition above 1,100 deg/s or 6 deg per frame, the tablet cut aligned
  to within 3 deg, and the meter proven red on a broken path.

## Consequences
- Result: peak speed 455-959 deg/s, largest per-frame turn 0.5-4.8 deg. The limits are calibrated to this
  result, not to evidence for flat screens (the only sourced figure, 15-18 deg/s, is for VR headsets).
- Revisit if the owner finds a move still uncomfortable: lower the limit, then fix the path that fails.
