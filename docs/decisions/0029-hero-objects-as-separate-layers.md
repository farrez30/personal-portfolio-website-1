# 0029. Hero objects ship as separate layer pictures (D); photo-film flipbook (A) kept as a method

- Date: 2026-11-30
- Status: Accepted

## Context
The portfolio's scroll story will have hero objects that change or come apart between sections.
They need a delivery format. A burger was used as the test object for the comparison (it is not part of the site).
Five formats were compared on that one object, side by side on one clock: A image-sequence (WebP), B stacked-alpha
video, C native transparent video (VP9), D separate layer pictures moved by code, E 3D model.
Evidence is in the work folder and the ai-farrez reference `video-ai-alpha-berlapis.md`.
Measured: A 5.5 MB for three clips (alpha lossless), B 4.2 MB (alpha edges degrade), C 19 MB (no Safari
alpha yet), D 0.07 MB for five layers. 3D from a single image looked poor; a finished CC BY model
looked good but cannot take a hand-over to the photo style.

## Options considered
A, B, C, D and E as above; D+A mixed (flipbook only while the cheese melts, layers afterwards).

## Decision
Decided by Farrez on 2026-11-30: use **D** for now. Keep **A** as a documented method for cases that
need a photographic look. B and E are dropped; C is dropped for Safari and weight. D+A mixed was tried and rejected (visible jump at the hand-over, silhouette overlap 0.94).

## Reasoning
In Farrez's words: "sudah cakep, untuk sekarang kita pakai D dulu, tapi simpan metode dan gaya A
suatu saat mungkin perlu". D feels like stickers that can be dragged; A feels like a filmed advert.
D is about 80 times lighter, works in every browser and reacts to the pointer.

## Consequences
- Layers come from one exploded frame, so hidden back sides are missing: avoid sharp turns.
- Dragged layers return to their place by a damped spring in the order they were grabbed, and the
  stacking order is restored when each layer starts to return (no flip at the end).
- Anything that must show real melting or fluids goes back to A (not built into D).
- Revisit if a page needs melting or a free camera, or if D's layer cut looks wrong on phones
  (not yet tested on a phone or Safari).
