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
