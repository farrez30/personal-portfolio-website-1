# 0033. City layout: hierarchy-first generator with measurable rules

Date: 2026-12-01. Status: Accepted. Decided by: Farrez, in his own words ("blok kotak seragam dan susunan aneh", "kantor sendirian di satu blok", "jalan tol penghubung biru terbaca sebagai air", "riset layout kota modern ... bukan karangan"); the technical choice among the options below was made by the agent on the autonomous run while Farrez was asleep (drafted by the agent, not corrected by Farrez).

## Context
The old city (`kota.js`) was a 10 x 10 uniform grid of 56 m blocks with a ring road, four radial roads, a straight blue elevated toll road, a river that cut through buildings, 1400 cars on a 22-line grid, and 700 amber orbs flying in arcs to the office roof. The office (the only 3-floor building, 10 m above the pavement) stood alone in a block while neighbours were up to 160 m tall. Nothing about the layout was testable.

## Options considered
1. **Organic grid, Townscaper style.** Irregular quad cells relaxed from a hex grid. Pretty, but lots, bridges and traffic loops need a polygon library and the result is hard to assert in Node.
2. **Tensor-field streamlines (Chen et al., ProbableTrain).** The most "real" road networks, with water cutting streamlines. Needs integration, seeding and polygon clipping; the reference code is LGPL, so we would write it from scratch, and tuning to fixed widths and bridge angles is hard.
3. **Hierarchical lot grid with jitter (chosen).** River first, then classed roads (local 11, collector 16, arterial 28 m, river 60 m) on irregular grid lines, one diagonal arterial to break the grid, blocks = cells, lots = perimeter strips 14 to 26 m deep (so every lot has a street frontage by construction), tall buildings only near a downtown centre. Every rule is a closed-form check in plain Node.

## Decision
- Pure generator `kotaTata.js` (no three.js, no `Math.random`, hash-based seed), geometry helpers in `kotaGeo.js`, `kota.js` keeps the public API (`JALAN_DEPAN`, `ATAP_KLIEN`, `POSE_KOTA`, `kulitGedung`, `batasKota`), `kota3d.js` builds indexed meshes.
- The front road stays at z = 15 (16 m collector) because `naskah.js` flies the camera up over it; the camera poses are unchanged.
- River on the east side, nearly straight where it passes the office (only collectors and arterials bridge it, crossing at 81 to 99 degrees), riverside arterials on both banks, plaza and park next to the office.
- Heights fall off exponentially from a downtown centre placed behind the office as seen from the city camera. Because the office is fixed at 3 floors (10 m), the buildings within two blocks (144 m) are low (at most 8 m, ratio 1.25); the office stands out by a red roof, a rooftop mast, a plaza and an accent colour no other object uses. Mid-rise neighbours, as the research suggested, are impossible at that scale.
- Roads are warm grey and the toll road salmon with light edges: blue is for water only (OSM, Google, Apple maps agree), and the hue gap to water is tested at 60 degrees.
- Cars (64) circle blocks one-way on the right lane and slow in corners (Mini Motorways). The old "orbs on arcs" are replaced by amber pulses that run along the roads from the city edge to the office entrance, plus a thin cable line, so the "data flows to the office" reading has a path.
- Budget: 4 draw calls, 92 thousand vertices, 228 thousand triangles with shadows (look-dev sheet allows 250 thousand).
- `tests/stasiun-kota-tata.test.mjs` asserts 17 rules; each checker in `tests/kota-aturan.mjs` is also run on a deliberately broken city and must report it.

## Consequences
- Road colour changed from `#4b4a5c` (bluish dark) to warm greys; `docs/look-dev/cerita-v5.md` updated.
- Tweaking widths, block sizes or heights is a numeric change followed by the tests; adding a district rotated against the grid would need oriented lots (not supported).
- Revisit if the office is enlarged (the 1.2 to 1.5 neighbour ratio then allows taller buildings), or if the city needs to be seen from a pose other than `POSE_KOTA`.
