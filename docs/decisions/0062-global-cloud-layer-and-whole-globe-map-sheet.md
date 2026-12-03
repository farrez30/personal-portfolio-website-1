# 0062. One global cloud layer, and a map sheet that covers the whole globe

- Date: 2026-12-04
- Status: Accepted (extends 0059)

## Context
After 0059 Farrez reported two problems. First, the clouds felt localized to Indonesia. Second, on a phone the
south edge of the map sheet still showed while it bent into the globe. He asked for research into how realistic
zoom-outs show clouds.

The 3D cloud deck from the city is scaled 135 times when the map takes over, so on the map it is a cluster about
13° across around Jakarta. Outside that cluster the map had no clouds at all.

Research (subagent, sources: NASA MODIS cloud fraction, Google Earth cloud docs, Unreal and MSFS volumetric
cloud layers, a three.js planet engine) agrees that clouds are one layer over the whole planet, driven by a
coverage map. From above the deck they stay visible as a surface texture; they do not part and vanish. Earth
averages about 67% cloud cover, densest along the equator (ITCZ) and lightest around 20° to 30° latitude.

## Options considered
1. Make the 3D puff deck wider. Rejected: thousands of puffs, and it is still a finite disc.
2. **A procedural coverage function of the unit-sphere direction, drawn on the flat map, the map sheet and the
   globe (chosen).** One function, so the clouds line up at every hand-over.
3. A baked equirectangular cloud texture. Rejected: an extra 1–2 MB download, and blurry when the map is close.

## Decision
- `awanGlobal.js`: value-noise fbm, with latitude bands for the equator, the subtropics and storm belts. Coverage
  is about 36%, lower than Earth's 67%, so the network map stays readable. Cloud edges are crisp at any zoom
  (`fwidth`), with a lilac rim and a thin ink line, to match the toon puffs.
- Flat map: clouds appear once the camera is above the puff deck. Outside the deck's reach (55–85 map units from
  Jakarta) they are full from the swap on, so the deck sits inside a continuous layer. The puffs finish dissolving
  at 80% of the path (`BUKA_SERAH`).
- Globe: the day side shows the same clouds. At night they are dim grey patches that hide some city lights.
- Map sheet: it covers all longitudes, and its flat plane runs 40° past both poles. Inside the old map box it uses
  the map texture, outside it the globe's day texture, which has the same palette. Rows past a pole fold over the
  pole and fade out before the bend completes.
- Parts more than 29° from the look point bend faster, in proportion to their distance. With a uniform blend the
  poles and the far side reach the sphere last and stick out above it as an inked paper flap. Within 29° (every
  city, and the swap) the bend is unchanged.
- Sheet parts that are fading write alpha 0.5 in the normal pass, and the ink pass skips edges that touch them.

## Reasoning
Farrez asked for the research and for realism ("biar realistis"). The global layer is what every engine and
real-world reference in the research shows.

## Consequences
Clouds now cover parts of Indonesia at the end of the map chapter. Revisit `AWAN_GLOBAL.ambang` if the network
needs to be clearer. The noise is computed per pixel: 6 octaves on desktop, 5 on phones.
