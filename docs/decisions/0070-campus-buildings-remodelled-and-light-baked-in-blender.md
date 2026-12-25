# 0070. Campus buildings remodelled and light-baked in Blender

Date: 25 Dec 2026
Status: Accepted

## Context

After the dusk pass (0069) the campus still read as identical open boxes. A one-building trial rebuilt in Blender
(bpy) with baked Cycles light scored clearly better side by side, at similar frame time.

## Options considered

1. All seven buildings remodelled and baked, loaded per building after the world is ready.
2. Only the first building.
3. Keep the dusk look (0069), no downloaded geometry.

## Decision

Option 1. Decided by Farrez ("Ya, ketujuh gedung").

## Reasoning

"Gedung jadi punya bentuk." (Drafted by the agent from the trial result, not corrected by Farrez.)

## Consequences

- About 4 MB extra download for seven buildings on full quality. Skipped on weak phones (`hemat`), Data Saver,
  and 2g/3g; the old geometry stays there and whenever a file fails to load.
- Own file format (gzip through `DecompressionStream`) instead of Draco or meshopt: no decoder library, so the
  initial JS budget is untouched. The loader is a lazy chunk.
- The CI budget gate runs on a 4-core runner (`hemat`), so it does not see these files. A test caps their total
  size instead.
- Editing a building in `lantai.js` now needs a rebake (`scripts/gedung-bake/README.md`).
- Revisit if visitors are mostly on slow mobile data, or if building content starts changing often.
- Merging the speed work (mutu.js) pushed initial JS past the 569 KB budget. A build step now strips
  indentation, comments and escaped tabs from shader strings (568.1 KB). The margin stays under 1 KB.
