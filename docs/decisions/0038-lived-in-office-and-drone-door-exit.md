# 0038. A lived-in office floor and a drone flight through a glass door

Date: 2026-12-01. Status: Accepted. Decided by: Farrez (brief relayed by the parent session: "ruangan terasa
seperti aula kosong atau gudang", wants carpet and detail, and wants the camera to fly in and out through the
office door like a drone).

## Context
The 40 x 8 m office floor held 7 story desks, 2 pillars, 2 plants and 4 people (about 80 m2 per person) on a
plain dotted floor. The exit to the city squeezed between two mullions and passed through the sill band, which
filled the screen as a beige wall for 0.1 s (contact sheet `sebelum-desktop-pintu`). References and numbers:
`_referensi/portofolio-arah/referensi-kantor.md` (Accor Jakarta seen directly; Arcedior, Oktra, Interface,
Framery and door makers via the researcher, partly from search summaries).

## Options considered
1. CC0 glTF office kits (Kenney, Quaternius). Faster detail, but adds GLTFLoader and a second visual language
   next to the toon primitives, and does not fix placement. Rejected for now.
2. Shrink or split the floor so 7 desks look dense. Moves every story desk and camera pose. Rejected.
3. Keep the story desks and camera poses, fill the gaps with zones built from the same primitives, and tile the
   floor with a repeating carpet texture tinted per zone (chosen).
For the exit: (a) keep the window gap; (b) a street-level entrance (the office is on the 2nd floor, so the camera
would need a stair or atrium); (c) a sliding glass door onto a small terrace on the 2nd floor (chosen).

## Decision
- Zones: open plan in the west with 8 filler desks (1.4 x 0.7 m) between the story desks, felt dividers and a
  plant at each cluster end; lounge, phone booth and server room in the middle; reception with a checkered carpet
  patch near the door; glass meeting room (8 seats, whiteboard, wall screen, pendant lamps) and a pantry
  (fridge, sink, coffee machine, water dispenser with a gallon, bar table) in the east. 25 people, about 13 m2
  each (Arcedior 12-19), with arms and poses: typing, resting, talking, carrying a laptop, pointing, holding a cup.
- Floor: one `karpet` material (50 cm quarter-turn carpet tile, canvas texture, grey) tinted by vertex colour per
  zone, one `papan` material (wood planks) for pantry and terrace. Central aisle stays the plain warm base.
- Door: a two-leaf sliding glass door, 2.0 x 2.5 m clear, at x = 7. The leaves are their own two meshes; they slide
  by camera distance (open within 2.2 m, closed beyond 3.8 m), so scrolling back closes them in reverse.
- Camera path `pintu` (was `jendela`): from the habits desk past the standing colleague, level at 1.7 m through the
  door and over the terrace railing, then the same vertical climb over the street to the city shot.
- Budget: 9 merged meshes for the floor (was 8), 13-35 draw calls per stage, about 94 k floor triangles (people's
  limbs use low-segment capsules, desk legs have no bevel).

## Consequences
- Tests: `stasiun-kantor.test.mjs` (density, zones, non-repeating posters, sightline to each story desk, triangle
  and mesh budget, carpet pattern); door tests in `stasiun-jalur.test.mjs` (raycast incl. door leaves, door fully
  open at the threshold, clearance to jambs, level over the terrace, terrace not inside the city). Each checker was
  shown red on a broken scene.
- Story props on the desks are unchanged; the parent session will replace the per-desk story later.
- Revisit if the phone frame time rises above the look-dev budget, or if the owner wants model kits after all.
