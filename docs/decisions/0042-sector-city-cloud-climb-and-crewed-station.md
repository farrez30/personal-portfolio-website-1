# 0042. Sector city at dusk, a climb through 3D clouds, signal threads, and a crewed station

- Date: 2026-12-03
- Status: Accepted. Extends ADR 0033 (city), 0037 (cross-scale handoffs) and 0024/0031 (lab module, station orbit). The map beat of ADR 0036 and the chapter text of ADR 0039 stay.

## Context

After the campus (ADR 0040), Farrez asked for the stages that follow it: a city with texture and life (traffic, miniature look, clouds), clouds that close while zooming out to space and open on the way back, and a space station (not a satellite) where crew operate it, design systems being built and watch the Earth and the network between cities, with projects kept as dioramas in the lab module. The feeling to carry: software runs nearly every sector, and computing is moving into orbit. Board, research, Flow concepts and a three.js previs with one camera path: `_referensi/portofolio-arah/kota-stasiun/` (`index.html`, `previs/index.html`).

## Options considered

- City: A daytime diorama with tilt-shift (7/10), B dusk with lit windows (6/10), C districts per sector (harbour, wind and solar, hospital, robot factory, buses, drones) wired to the campus (8/10, agent pick).
- Clouds: A flat inked billboard puffs, one instanced draw call (8/10, agent pick), B volumetric toon cumulus from merged spheres (6/10), C a screen-space cloud iris in the post pass (7/10).
- Station: A rotating cutaway ring (6/10), B ISS-like truss and modules with a robot arm, cupola and cutaway lab (8/10, agent pick), C orbital data centre with radiators and lasers to cities (7/10).
- Data lines replacing the orange data balls: 1 signal threads per person, car and building to rooftop antennas, then thicker arcs to the campus (8/10, agent pick), 2 tidy pipes along the streets (6/10), 3 arcs from districts to the campus (7/10).
- Map: keep the Nusantara map between the clouds and the globe, or skip it.

## Decision

Decided by Farrez on 3 Dec 2026 after the board and previs:
- City C, with a fast-forward from day to dusk (B) while the camera pulls back.
- Clouds B, volumetric cumulus. The agent's 6/10 is recorded (heaviest on phones; a camera inside a sphere sees the ink hull from inside), mitigated by closing the screen cloud cover fully before the camera reaches the clouds.
- Station B and C combined, without lasers to the cities.
- Data lines 1, signal threads in the manner of the film Lucy.
- The map stays; the clouds replace the paper haze that hides the city-to-map swap.

## Reasoning

In Farrez's words: the orange data balls should become "line benang tipis ... seperti di film Lucy ... setiap gadget punya garis benang sinyal datanya sendiri yang saling terhubung"; the rest are his picks on the board ("C dengan efek transisi fast forward B", "B: awan tebal 3D", "gabungan B & C, tanpa laser ke kota", map "tetap ada"). The reasons per option were drafted by the agent from his words, not corrected.

## Consequences

- City: sector districts join the `kotaTata.js` generator and its tests; window atlas and roof tiles per ADR 0041; time of day becomes a scroll-driven value (sun colour, ambient, window emissive, headlight trails), not a fixed palette.
- Data threads: one `LineSegments` for all threads with a flowing-highlight shader, owners' positions updated per frame; rooftop antennas and thicker arcs to a campus antenna. WebGL lines are 1 px; if they vanish on dense phone screens, move to ribbons.
- Clouds: merged cumulus spheres plus an inked hull, at most a few draw calls; the swap happens under full cover in both scroll directions (ADR 0037 timing).
- Station: the satellite "stasiun" model and lab entry (`satelit.js`, `zoom-satelit`, `lab.js`) are reshaped into truss, modules, cupola with a holographic Earth, robot arm placing a half-built module, a server module with radiator fins and rail robots; crew as instanced figures with short loops.
- Budget: phone under 100 draw calls; the previs (100 to 550 calls, nothing merged) is not a measurement. Revisit the cumulus if a phone drops frames in the climb, or the threads if they read as clutter.

- Update 2026-12-04: after seeing the first build, Farrez found the screen-space circle closing over a few 3D cumulus spheres odd, and the clouds too few to feel like flying through them. The spheres and the circle were replaced by three cloud layers (1.9, 2.6, 3.4 km) drawn in the final pass, anchored to the world by the frame footprint, so the camera rising face-down passes through each layer and the gap over the client roof shrinks like a real hole in the clouds. Signal threads now pulse with their own phase and speed instead of in unison.
- Update 2026-12-04 (second round): Farrez found the screen-space layers flat, the motion not smooth, and the sense of passing through layered clouds still weak, and asked for research first. Research (Atmos case study on Awwwards, drei Clouds, mrdoob's clouds demo, GPU Gems 3 ch. 23) showed that screen-space overlays have no parallax and that sites selling a cloud fly-through use real 3D cloud geometry, instanced in one draw call, plus thin passes near the lens. The final-pass layers were replaced by three decks of instanced 3D cumulus (1.5, 2.8 and 5 km, 624 puffs, `awan.js` and `awan3d.js`), each a large body with smaller puffs on its rim, with a gap over the client roof and the camera's approach lane. Thin cel-shaded mist sheets lie on the camera path; each fills the screen as the camera leaves it and then erodes. The same decks are placed in the map scene at the handoff scale, so the clouds coincide on screen during the crossfade (tested under 0.01 NDC) and melt from the edges after the swap. This needed the city camera distance during the climb to be measured to the roof instead of to the old look-at point (a 2.4% scale mismatch). Puffs carry no ink between each other, only against the ground: they write their depth with a zero normal in the normal pass, and the final pass skips edges between two cloud pixels. The handoff lasts 3.4 s instead of 2.6 s. The camera never enters a puff and the city core stays visible from the camera all the way up (both tested along the sampled path).
- Update 2026-12-04 (third round): Farrez asked for a stronger sense of passing through, less stiff mist, a melt without balls, and for the centre gap to close slowly. Added rings of puffs around the camera path at 1.25, 2.3 and 3.9 km that pass right in front of the lens and then deflate, gap-filler puffs that drift from the gap rim to the centre (the 2.8 km deck partly from 3.1 km camera height, the 5 km deck fully from 5.3 km, closed before the swap with the red marker on top), opaque lumpy mist that erodes instead of fading, and a melt on the map that erodes each puff into chunks (gap first, then the deck edge inward). All per-puff motion runs in the vertex shader from camera height, so colour and normal passes match; JS mirrors in `awan.js` are tested.
- Update 2026-12-04 (network and sky): Farrez found the red map and globe dots too large and read them as a cyber-attack map. He chose "signal blue" (#2f7fa6 by day, #9fe0f5 at night) from a three-option board, because it is the same language as the city's signal threads. Branch dots, routes, globe dots and the Jakarta glow are about half their former size, and the lilac fifth packet colour replaces the pink-red one. Dragging the globe now also turns the starfield by the drag angle and tilt. Research (CesiumJS ScreenSpaceCameraController, globe.gl orbit controls, the skybox convention) shows that dragging a globe reads as the camera orbiting, so the sky must turn with the view. The automatic spin stays Earth rotation, with the stars fixed.
