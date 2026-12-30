# 0074. The world reads as a lit model village

Date: 2026-12-30. Status: accepted (Farrez picked it from a four-direction comparison board, then approved one room).

## Context

The campus rendered as flat toon colour with ink lines. Objects read as unfinished, most of all floors, walls, the
ground and the satellite lab. Phones are the priority target.

## Decision

A "living model village": surfaces have material (grain, plaster, fabric) and soft light, ink lines come off scenery,
the 2D characters stay as they are. Material detail is baked in Blender where a bake already exists (buildings, lab
body) and comes from one small noise texture elsewhere. No new library, pass, light or external asset.

## Alternatives not taken

- Keep toon and only add detail geometry: did not remove the flat look.
- Full PBR materials with runtime lights: more GPU work per pixel on phones.
- Redraw characters in 3D: Farrez chose to keep them.

## Consequences

Changing building or lab geometry means rebaking. Sheet: `docs/look-dev/maket-hidup.md`.
