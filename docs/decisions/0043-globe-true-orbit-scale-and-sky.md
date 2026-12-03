# 0043. Globe: true orbit heights, a farther camera, and a sky with Sun, Moon and Milky Way

- Date: 2026-12-04
- Status: Accepted (supersedes the orbit-scale part of 0031)

## Context
Farrez asked whether the satellite and station orbits sit too close to Earth, how they compare with the real
ones, and why the sky has no Sun or anything else. Measured from `peta.js`: the station was at 2,038 km (the ISS
flies at about 420 km), MEO and GEO were compressed to about 5,100 and 6,700 km (real 20,200 and 35,786 km), and
satellite models are about 10,000 times too large. The comparison board is in
`_referensi/portofolio-arah/kota-stasiun/skala-orbit/`.

## Options considered
1. A: lower the station to ISS height and keep MEO and GEO compressed (recommended by the agent, 7/10).
2. **B: every orbit at its true height, camera pulled back until GEO fits (chosen; rated 5/10 by the agent,
   because Earth shrinks to about a fifth of the frame).**
3. C: keep 0031 and label the true heights.
Sky: 1. sunrise at the Earth's limb, 2. a small Moon, 3. a faint Milky Way. Farrez chose all three.

## Decision
B plus sky 1, 2 and 3. Decided by Farrez. Reasoning drafted by the agent from Farrez's words, not corrected:
he wants to see how it really looks ("real nya bagaimana"), so the heights are true and only object size stays
exaggerated.

- Heights are linear everywhere (1 unit = 63.71 km): station 420 km, client LEO 1,600 km (still LEO, and far
  enough above the station that the oversized models never touch it), MEO 20,200 km, GEO 35,786 km.
- Closing camera: 1,400 units on desktop (Earth about 23% of frame height), 1,000 on phones. GEO crosses the
  frame edge on purpose; the camera stays at least 300 units outside GEO.
- Station model scale 1.4 to 0.5, so its Earth-facing solar panels stay above the atmosphere glow on every
  orbit phase (tested). Network arcs capped at 3 units instead of 12, under the station orbit.
- Map to globe hand-off: the cross-fade moves to e 0.105 to 0.25, because the map camera now climbs faster and
  the map plane edge would enter the frame after e 0.25.
- Sky is drawn by direction only on the far plane (no parallax, Earth hides it through depth) and turns with the
  drag. The Sun sits just inside the Earth's upper-left limb from the desktop pose: the atmosphere on that side
  glows orange and the edge of the Sun peeks out. The Moon is a toon-lit crescent, about 3.5 times its real
  angular size. The Milky Way is 2,600 faint points (1,600 on phones) around a tilted band plus a very faint tint.

## Consequences
- Earth and the city network read smaller in the closing frame; that is the cost of true heights.
- Revisit if the network is no longer legible on phones, or if the station zoom ever needs a larger model.
- Update 2026-12-04: Farrez pointed out that the sunlit side should not be night. Earth now mixes a day texture
  (`bumi-siang-*.webp`, the same palette as the Nusantara map) and the night texture by the sun direction, with a
  hard toon terminator and a thin orange dusk band. From the closing pose the camera sits in Earth's shadow (the
  Sun is just behind the limb), so the visible limb is exactly at dawn; the day side shows once the Sun leaves the
  disc during the pull-back or when the globe is dragged (`ukur-stasiun.mjs --seret`).
- Update 2026-12-04 (zoom): the hard terminator read as rough, so night blends to a dimmed, slightly warm day colour
  and then to day over about 12 degrees. The globe can be zoomed in the closing scene with Ctrl or Cmd + wheel
  (trackpad pinch included), two-finger pinch on the drag zone, and faint +/- buttons (`ZoomGlobe.jsx`, hideable,
  choice kept in localStorage). Zoom scales the camera position and look-at from Earth's centre between 260 units
  and 1.8 times the pose, and returns to 1 when the camera leaves the scene. Client satellites keep the same screen
  size as in the pose (scaled by camera distance), so up close they look small against Earth; their heights stay
  true and only their size is exaggerated.
- Update 2026-12-04 (station zoom): Farrez found the dive into the station and the way back out messy. Contact sheets
  showed the camera sweeping round half the Earth (Sun and Moon crossing the frame), a flat pale day side filling
  the background, and a dark beat at the glass. Now Earth turns the station toward the camera during the first 35%
  of the path (`arahkanStasiun`, reversed on the way out), so the camera dives almost straight onto the night side.
  The window glass is see-through: from 30% of the path the lab interior shows inside the glass circle (a second
  render of the lab from L0 pulled back by the camera's distance to the glass, near plane behind the glass), tinted
  45% glass blue, up to 0.55 strength when the glass fills the screen; the cross-fade into the lab then starts at
  0.6 with no dark beat. The way out plays the same frames backwards.
