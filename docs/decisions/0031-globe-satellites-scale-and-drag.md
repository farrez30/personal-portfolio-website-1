# 0031. Globe: hundreds of small cities, satellite models, orbit scale, and a draggable Earth

- Date: 2026-12-01
- Status: Accepted (extends 0030; replaces its 14-city, 19-arc numbers). Orbit scale superseded by 0043.

## Context
Farrez asked for four things after the first network shipped (0030): a network that reaches hundreds of
small cities and countries without clutter, satellites that read as satellites instead of boxes, a check
of whether satellites are too near or too big, and an Earth the visitor can turn by hand.

## Scale, in numbers
1 globe unit = 63.71 km (R = 100 = 6,371 km). The closing camera is 470 units from the centre (fov 38).

| Thing | Real | Before | Now |
|---|---|---|---|
| LEO altitude | 400 to 2,000 km = 6.3 to 31.4 units | clients at r 150 to 186 = 3,186 to 5,479 km (MEO class, 50 to 86 units up) | clients at r 115.7 (1,000 km), exact |
| ISS-type station | about 400 km | r 132 (2,038 km) | unchanged: the zoom path depends on it |
| MEO (GPS) | 20,200 km = r 417 | none | r 180 (compressed) |
| GEO | 35,786 km = r 662 | none | r 205 (compressed) |
| Satellite size | 2 to 100 m | body 4 and wing span 12 units (255 and 764 km) | body 2.6, wing span 13.5 (860 km) |
| Network arcs | n/a | up to 45 units above ground | at most 12 (r 112.35) |

Answer to "too near or too big": before, yes to both. The orbits were three to five thousand kilometres up
and the bodies a quarter of a thousand kilometres wide. Now LEO is at its true height and the layers read
as LEO, station, MEO, GEO. Satellites are still exaggerated by roughly 10,000 times (a 100 m station would
be 0.0016 units, far below one pixel at about 2.4 px per unit), so the exaggeration is the one lie we keep.

## Options considered
1. True scale for every layer: MEO and GEO fall at or behind the camera, and satellites vanish.
2. Everything compressed: LEO looks like a shell hugging the globe, which is not what LEO looks like.
3. **True up to 2,000 km, logarithmic above, anchors at 20,200 and 35,786 km (chosen).** Order and spacing
   stay readable, the camera pose and the station zoom path stay untouched.

## Decision
Option 3. Decided by Farrez's delegation on 2026-12-01 (he asked for the compromise and its reason to be
written here); drafted by the agent from his words, not corrected.

- Clients map to layers: Coderoach LEO, MitraPlus MEO, personal GEO. Kepler laws kept, so LEO turns in about
  90 s and GEO in about 200 s. GEO is not synchronised with Earth's spin.
- Network: 14 hubs plus 420 small places. Each place links to its nearest more important node, but a hub
  wins if it is within 1.5 times that distance. Dot size and line alpha fall in three steps with distance
  to the root hub (1,200 and 2,800 km). Arcs are great circles raised by `r + h sin(pi u)`, h capped at 12,
  so they never touch the orbit rings and never dip below ground (quadratic Bezier did, once capped).
- Packets: constant speed (120 units per second, period clamped to 0.55 to 2.2 s), thin (0.5 units), from
  parent to child, 100 on desktop and 56 on phones, one instanced mesh. Position is a pure function of the
  clock, so frame rate does not change speed.
- Satellites: three low-poly models (communications with gold foil body, jointed panels, dish and whip
  antenna; weather with sensor barrel; mini station), one instanced mesh each, group colour only on a marked
  band through a patched `color_vertex` chunk. Oriented like the station: dish toward Earth, wings along the
  orbit normal.
- Dragging: Earth, network, rings and client satellites are one group; the satellites still orbit inside it.
  The station stays in the world frame because the zoom camera follows `rangkaStasiun`. Mouse turns both axes
  (tilt capped at 0.9 rad); touch turns horizontally only, since the vertical axis belongs to page scroll
  (`touch-action: pan-y` on a zone behind the text). Release gives inertia (max 3 rad/s, 0.55 s decay) and
  the slow spin ramps back in over 2.5 s. Reduced motion keeps the drag (direct manipulation) but drops inertia and auto-spin.

## Reasoning
Pixels decide: at 2.4 px per unit only an exaggerated satellite is visible, and only compressed MEO and GEO
fit in the frame. Keeping LEO exact preserves the one comparison people know (satellites hug the Earth).

## Consequences
- Data: Natural Earth populated places 10m (public domain, naturalearthdata.com, nvkelso/natural-earth-vector
  `ne_10m_populated_places_simple.geojson`, 4.9 MB, fetched 2026-12-01, not committed). Only longitude,
  latitude and rank are kept (7 KB) by `scripts/susun-kota-dunia.mjs`: all country capitals, then the largest
  cities at least 300 km apart. No new dependency.
- The station is not dragged with the group, so during a drag it keeps its own orbit. Revisit if the zoom
  path is ever rebuilt on the group frame.
- Revisit the 100-packet cap if phones drop frames; the cap is one number in `peta3d.js`.
