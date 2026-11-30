# 0030. Globe: world city network and slow spin, written in three.js

- Date: 2026-12-01
- Status: Accepted

## Context
In the last story beat the globe showed only Jakarta and one branch, and the Earth stood still.
Farrez asked for the Earth to rotate from space, a network across big cities worldwide, and the same
visual language as the architecture diagram (dashed lines that flow, light packets at different speeds).
He also pointed at the open-source repo "God Mode"; research found the likely match: bilawalsidhu/gods-eye-view
(MIT code, CesiumJS, some data is non-commercial), plus small clones and three-globe/globe.gl (MIT).

## Options considered
1. **Write it in three.js ourselves** (no new dependency).
2. Use three-globe (MIT): arcs with per-arc dash animation, but it brings its own globe and textures.
3. Add God's Eye View style sensor looks (CRT, night vision, thermal) as a display mode.

## Decision
Decided by Farrez on 2026-12-01: option 1, and the Earth spins slowly and continuously.
He chose the recommended options and did not add a reason in his own words.

## Reasoning
No new dependency, the existing ink-style globe stays, and patterns are borrowed (arc height by distance,
dash shader, packets, pulsing city dots) without copying CesiumJS code or restricted data
(TeleGeography cables, Google 3D tiles, some camera feeds).

## Consequences
- 14 cities, 19 arcs, one light packet per arc (two where marked), periods 1.2 to 3.8 s.
- Earth turns once in 360 s, eases in over 2.5 s, and eases back to the base orientation within about 0.4 s
  when the camera leaves, so the map-to-globe handoff stays aligned.
- Spin stops when paused or with reduced motion; the network is then drawn still.
- Revisit if the spin breaks a handoff on phones, or if a sensor-look mode is wanted later (option 3).

- Update 2026-12-01: the city and arc numbers above were extended by 0031 (434 places, arcs capped at 12 units, faster packets, a draggable Earth).
