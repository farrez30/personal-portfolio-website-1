# 0031. Office scale table and an automatic collision gate

Date: 2026-12-01. Status: Accepted. Decided by: Farrez ("Ya, A lalu B", after the audit of the 3D world).

## Context
Audit of `lantai.js` found: a seated person modelled as a standing capsule that cut through the chair
(seat at 0.43-0.49 m, capsule 0.13-1.12 m), standing people floating 13 cm above the floor, the scale
cord piercing the red note in the middle of the pan, and a ring, a plant and two map stacks overlapping.
None of it was caught by a test.

## Options considered
1. Fix the offsets by eye. Cheap, but nothing stops it from coming back.
2. Shared dimension table plus a test gate in Node (chosen).
3. Replace the people and furniture with CC0 glTF models. Does not remove the cause (placement), and adds a loader dependency.

## Decision
- Parts are grouped (`kelompok`): a chair, a person or a scale may touch itself, nothing else may enter it by more than 5 mm (2 mm-thin things use half their thickness).
- Seated person: pelvis on the seat (0.485 m), thighs horizontal, shins to the floor, head top 1.27-1.36 m (anthropometric tables, HK and US/Japan populations, not Indonesian). Standing person: soles at y = 0, about 1.7 m.
- The scale hangs its pan on two cords at the pan rim plus a yoke, so goods in the middle of the pan are not pierced.
- The flying note leaves and lands only along the pan's z axis (between the cords), turns at most a quarter turn (the sheet is a plain rectangle, so a half turn looks the same), and tilts only after it clears the cords.
- `tests/stasiun-ukuran.test.mjs` checks collision, floating (1 cm), scale and the note's flight frame by frame, and each checker is proven red on a deliberately broken scene.

## Consequences
- New props must be placed through a group and pass the gate; intentional floaters (shield, flying packets, the extra card) are listed with a reason in the test.
- The thresholds are proposals from research (SceneEval uses 1 cm for support); revisit if they flag something that looks right.
