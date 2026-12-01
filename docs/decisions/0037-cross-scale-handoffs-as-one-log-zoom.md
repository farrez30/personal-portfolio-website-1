# 0037. Cross-scale handoffs as one log zoom, swapped at matched size under haze

- Date: 2026-12-01
- Status: Accepted (supersedes the handoff part of 0036)

## Context
Farrez still saw glitches in the city to map and map to globe handoffs after 0036 and asked that the camera
visibly zoom out first, then change stage smoothly, based on research. Measurements (`scripts/ukur-skala.mjs`,
production frames every 0.05 s in `_referensi/portofolio-arah/lembar-kontak/transisi-skala/sebelum-*`):
- The 0036 composite mixed the two frames the wrong way round (`mix(dest, origin, w)`): at 0.95 s the map
  popped in at full strength, the blurred city came back for half a second, then the map again.
- The city only zoomed out 2x (0.3 decades at most 0.31 decades/s) before the crossfade, then the world jumped
  5,000x in 0.57 s: at the swap the city core was 39 to 47 times larger than the Jakarta dot.
- Map to globe was a 1.57 s crossfade with Jakarta 0.40 NDC apart in the two layers (a ghosted double image).

Research summary and sources: `D:\Projects\ayam\_referensi\portofolio-arah\riset-transisi-skala.md`
(Mapbox/MapLibre flyTo, van Wijk and Nuij via implementations, Cesium flight path and fog, Google LOD patents,
Earth Studio logarithmic altitude, Unity LOD, unpopping, Powers of Ten).

## Options considered
1. Keep 0036 and fix only the inverted mix. Still a 5,000x scale jump and a long ghosted globe fade.
2. **One log zoom per handoff, swap mid-motion at matched apparent size, hide the gap with screen haze and a
   persistent red marker; map to globe from the same camera mapped onto the sphere (chosen).**
3. Matched geographic footprint (city and map at the same km). Needs the map at 10 km per frame, where it has no
   detail, plus a cloud layer asset over two decades of scale.

## Decision
Decided by Farrez's brief (research first, zoom then change stage smoothly), reasoning drafted by the agent from
his words, not corrected.
- `rampa`: log distance with constant speed in the middle and linear ramps only at the ends, so no stop at the swap.
- City to map, 2.6 s (was 1.8): camera goes top-down over the client roof and rises; the swap happens when the
  0.82 km city core is 7.5% of the frame height, the same size as the 111 km Jakarta dot (scale factor 135).
  Crossfade 0.33 to 0.35 s. Paper-coloured haze covers everything outside a clear circle around the focus during the
  swap; a 5 px red marker bridges the roof and the Jakarta dot. As the haze thins the map pans and tilts to its pose.
- Map to globe, 2 s (was 1.6): the map camera rises along its view axis; the globe camera is that same camera carried
  rigidly from the map plane to the sphere's tangent plane at the look point, in km. Moving the camera's own lon and
  lat instead puts it 30 degrees south where the curve bends the whole picture (cities 0.28 NDC apart; now 0.001 to
  0.02 near the aim point, 0.115 at Medan). Crossfade 0.42 s at e 0.2 to 0.42 (a day map into a night globe needs the
  longer end of the 250 to 500 ms range), then it orbits out to the closing pose with log radius.
- Haze starts at a 1.2 km frame and is full at 2.6 km, before the 6 km city ground edge can enter a wide frame.
- The radial blur composite and its render target are removed. Haze and marker are two branches in the existing
  final pass.

## Consequences
- Results: swap size ratio 0.97 to 0.98, middle zoom speed 0.9 to 1 decade/s, no layer ever zooms back in, peak
  camera turn 110 deg/s and 1.2 deg per frame (limit 1,100 and 6). `tests/stasiun-skala.test.mjs` locks these (each test proven red on a
  broken path).
- 3 render targets instead of 4; no extra pass during a handoff.
- Fast scroll chains compress each handoff to at most 1.2 s, so the crossfade becomes about 0.16 s there.
- Revisit if the haze looks like a wipe on a real phone: lower `KABUT_SERAH` or widen `TUTUP_SERAH`.
