# 0040. The office floor becomes a studio campus, one building per division

- Date: 2026-12-03
- Status: Accepted. Replaces the single office floor of ADR 0038 for chapters 1 to 7; the chapter text of ADR 0039, the ten anchor ids, and the city, map, globe and lab stages stay.

## Context

Farrez found the office floor reads as one mixed hall with no partitions, and asked for "a big studio with many divisions, each with its own environment": IoT staff flying drones and testing robots, ERP showing many sides of a business (finance, operations, marketing, admin) or a miniature of linked systems (port to airport), marketing as a content studio where a post goes viral or flops, small business as a cafe with a queue at a POS tablet, sites and profiles as people introducing themselves with name cards. Board, research and previs: `_referensi/portofolio-arah/studio-divisi/` (`papan.html`, `previs/index.html`).

## Options considered

1. **A. One floor, seven partitioned rooms.** Keeps camera poses and tests; rooms stay about 5 x 3 m and still read as one divided hall. Agent score 6/10.
2. **B. A four-storey building in cutaway.** Going up tells "from one person to a whole company"; the full-building shot is the heaviest on phones. Agent score 8/10 (the agent's recommendation).
3. **C. A campus of seven buildings around a plaza (chosen).** Each division gets its own building, materials and mood; drone tests happen outdoors; the cafe faces a real sidewalk. Heaviest of the four and the most outdoor flying. Agent score 7/10.
4. **D. Seven dioramas on a model-maker's shelf.** Lightest; loses one continuous studio and repeats one move seven times. Agent score 5/10.

All four were compared as Flow concept images per scene and as a three.js previs with one shared scroll slider (camera path, rest 40% and move 60% per chapter).

## Decision

Option C, decided by Farrez on 3 Dec 2026 after comparing the camera previs of all four worlds.

## Reasoning

In Farrez's words: "studio besar, banyak divisi, masing-masing environment unik" (his brief), chosen after asking to "bandingkan dulu ada simulasi real arah gerak kamera nya di masing-masing dunia". The agent recommended B; that assessment is recorded above and C is built.

## Consequences

- `components/stasiun/lantai.js` is rebuilt as a campus: a shared room builder per division (as in `previs/dunia.js`) placed in seven buildings around a plaza, with the camera rising over roofs between buildings and diving in through the open side. The IoT and ERP props merged in PR #177 move into their buildings.
- Camera path: chapter poses inside or at the open side of each building, fly-over waypoints between them, and the exit to the city becomes the campus shrinking into one city block. Transition kinds (`blend`, `ikut`, `whip`, `layar`, `orbit`, `pilar`, `crane`, `pintu`) are re-chosen per pair; `pintu` is dropped.
- Tests: `stasiun-ukuran` (collision, floating, scale) keeps working per group; `stasiun-kantor` and `stasiun-jalur` are rewritten for the campus (no camera inside walls, roof clearance on fly-overs, sightline to each chapter's hero object, draw-call and triangle budget per chapter).
- Budget risk: outdoor shots see several buildings at once. Buildings out of view are hidden; distant buildings use a low-detail version. Revisit if a phone exceeds 100 draw calls or the look-dev frame budget in any chapter, or if the outdoor flights make the scroll feel slow.
- Build in steps, one division at a time, each measured on a phone, starting with the cafe.

## Implementation (7 Dec 2026)

- `lantai.js`: a podium (x -26 to 51, z -27 to 5, top at the old office floor, y = 0) on the office block, seven one-storey buildings around a plaza, open side toward the plaza, red roof over the back half only. Each chapter desk keeps its local camera poses and moves into its division's building. A gateway tower stands where the old roof beacon was, so the city's signal threads still end at `SUAR_KLIEN`.
- Transitions: `blend`, `ikut`, `whip`, `layar`, `orbit`, `terbang` (new), `crane`, then `kampus` (new, macro) to the city shot; `pilar` and `pintu` are dropped. Flights back out of the open side, rise to 7.6 m over the plaza, and dive into the next open side. Skipped jumps inside the campus fly the same way instead of blending through buildings. A whip turns toward the open side of the next building (its desk sits behind a wall), then flies in.
- City: the office-block reservation grows to the podium (lots on the east side and the courtyard trees inside it go); `kulitGedung` is empty; roads, `POSE_KOTA`, `ATAP_KLIEN` and `SUAR_KLIEN` are unchanged.
- Rendering: meshes merge per building zone; interiors more than 18 m away are hidden (the seven shells stay as the low-detail version); the shadow map fits the nearest building. Measured in Node (`tests/stasiun-kantor.test.mjs`): at most 54 draw calls and 55 thousand triangles in any chapter on a 390 x 844 phone, and every transition frame inside the 100 draw-call budget.
- Built in one pass rather than one division per PR: the buildings share the shell, flight and budget code, and the tests check all seven together. The hand-painted texture atlas of ADR 0041 is not applied yet.

## Revision v2: canal campus with terraces (8 Dec 2026)

The plaza layout above was not the agreed choreography. The one Farrez approved on 3 Dec 2026 is the v2 preview (`_referensi/portofolio-arah/studio-divisi/kampus2.html`, `previs/kampus2.js`): a winding canal, seven buildings on its two banks, terraces rising 0 to 5.2 m toward the east, and six story-driven transitions drawn from film references. Found when Farrez asked why the campus looked different; "Ya, ikut v2" is his answer. Decided by: Farrez.

- Layout: `LEMBAH` (north bank z -15, south bank z -7), canal centre `kanalZ(x) = -11 + 0.9 sin(x/6)`, four buildings north (dorongan, tarikan, kelangsungan, kebiasaan) and three south (harga-diam, biaya, data), each on its own terrace (`GEDUNG[i].h`). Two stepped footbridges, a drone field on the east terrace, a gateway mast on the biaya roof, a cafe awning.
- Transitions per pair: `susur` (gateway down the canal), `ikut` (a card in flight), `jalan` (a walker crossing the bridge, camera behind), `perahu` (a barge covers the frame, hidden cut to the opposite bank), `layar` (into a tablet, out of the ERP radar), `crane` (straight up and over), `drone` (leads from the test field to the IoT lab), `kampus` (macro to the city). `whip` and `orbit` are dropped.
- Camera orientation is blended as yaw and pitch (`tatapKe`), never by lerping the look-at point: a look-at point near the camera swings the view tens of degrees per frame. Crane keeps a fixed pitch for the same reason.
- Added a pointer parallax in `adegan.js` (camera slides sideways and up while looking at the same point; building phase only; off under reduced motion; touch drags horizontally).
- Measured in Node: all camera moves at most 6 degrees per frame (240 samples) and 1100 degrees per second; every phone frame inside 100 draw calls and 70 thousand triangles (palet and monitor stand bevels removed, pots and lamps lowered to fit).
- Not in this change: the 2D characters, objects, effects and per-building scenarios from the character round, then the texture atlas of ADR 0041 and the hero shot. They follow as separate PRs.
