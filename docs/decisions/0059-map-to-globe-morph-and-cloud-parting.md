# 0059. Map to globe as one morphing sheet, and clouds that part from Jakarta

- Date: 2026-12-04
- Status: Accepted (replaces the cross-fade part of 0037 for the map to globe hand-over)

## Context
Farrez reported two hand-overs that felt wrong. City to map: the clouds bunched up in the middle of the map and
then vanished all at once. Map to globe: the globe appeared as a disc in the middle of the map and then the flat
map disappeared. He asked for research on how this is done properly.

Frame-by-frame photos of the live site (0.1 s apart) confirmed both. The map clouds dissolved from the edge
inwards, so a single blob over Java was left and went in about 0.1 s. The map to globe hand-over cross-faded a
light flat map into a dark night globe in 0.2 s, and then the globe shrank too fast and slowed down.

Research (source code, not blog posts): Mapbox GL JS (`globe_raster.vertex.glsl`, smoothstep between zoom 5
and 6), MapLibre v5 (`_projection_globe.vertex.glsl`) and CesiumJS (`columbusViewMorph.glsl`, 2 s,
QUARTIC_OUT) all morph one mesh per vertex between flat and sphere positions instead of fading two pictures.
The d3 and Mapbox flyTo zoom paths (van Wijk and Nuij 2003) grow the frame exponentially, so altitude is
interpolated in log space.

## Options considered
1. Keep the cross-fade and only tune its timing. Rejected: the two pictures differ in shape and colour, so any
   fade shows a disc on a flat map.
2. **A map sheet in the globe scene that bends from the map's tangent plane onto the sphere (chosen).**
3. Hide the change behind a full white-out. Rejected: it cuts the shot instead of explaining the scale change.

## Decision
- `peta3d.js` adds a map sheet (`kulit-peta`) to the globe scene. Every vertex has a flat position on the tangent
  plane of the map's look-at point (`peta.js bidangSinggung`, the same plane the camera mapping uses) and a sphere
  position, and the shader mixes them by `lengkung`. The sheet is drawn as an overlay scene with its own normal-pass material
  that bends the same way, because the scene-wide normal override would draw it as a sphere. On a tall phone frame
  its flat south edge (the pole) shows for about 0.4 s, faded at the rim, and reads as a curling paper map. Bending
  earlier made it show sooner, so it stays; extending the sheet past the pole is the next option if it bothers.
- `naskah.js serah-globe`: swap to the sheet in the first 5% (the pictures match to under 0.01 NDC, and the
  camera's up vector follows the tangent plane), then climb at a steady rate in log altitude while the sheet
  bends, the sky goes day to blue to space, rings and satellites grow, and the Sun moves from over Jakarta to
  behind the Earth so night falls over Indonesia. 3 s instead of 2 s.
- City to map: the clouds part from Jakarta outwards with random spread, the puffs shrink as they go, the
  dissolve runs over most of the remaining path, and the zoom eases out over the last 42% (`RAMPA_PETA`). 4 s
  instead of 3.4 s.

## Reasoning
Decided by Farrez ("lanjutkan sampai tuntas" after asking for the research); the approach is the one every map
engine in the research uses.

## Consequences
The globe scene owns a background that changes during the hand-over, so the sky tint is measured from a fixed
base (`scene.userData.latar`). Revisit if the map texture changes, since the sheet reuses it.
