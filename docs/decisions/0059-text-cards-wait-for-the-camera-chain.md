# 0059. Text cards wait for the camera while a chain runs

- Date: 2026-12-04
- Status: Accepted (follows 0058: the camera now never cuts, so a chain can take several seconds)

## Context
Farrez: "sinkronkan kartu teks dengan posisi kamera".
- The card controller (`kartu.js`) picks the active card from the scroll position, the camera runs on its own
  clock. With a short move they stay close. In a long chain (0058, up to about 5 s) the card of the target
  anchor entered after 160 ms while the camera was still travelling, so the text came before the picture.
- Measured on the dev server, scroll straight to the closing scene: no card active during the whole move
  (about 4.9 s), the closing card active on the first 100 ms sample after the move ended.

## Options considered
1. Tie the cards to the camera pose directly. Touches the camera, the card controller and their tests, and
   collides with other sessions working on `adegan.js`.
2. Delay every card by a fixed time. Too late for short moves, still too early for long chains.
3. **The world reports "a chain is running" and the controller holds new cards (chosen).** Small, one flag.

## Decision
Decided by Farrez's brief; reasoning drafted by the agent from his words, not corrected.
- `adegan.js` calls `saatRantai(v)` when `rantai.length || blend?.rantai` changes; `DuniaV5.jsx` writes it to
  `kendaliLab.rantai` (reset when the world is released).
- `KartuBabak.jsx` passes it as `tahan` to `langkah()`. While held, the old card still leaves, no new card
  enters, and the settle timer restarts; the new card enters `SETEL_MS` after the chain ends.
- Without a chain the behaviour is unchanged.

## Consequences
- Test: `tests/kartu-babak.test.mjs` (waits during the chain, enters within `SETEL_MS` + 40 ms after, old
  behaviour without a chain). Verified red by forcing `tahan = false`.
- Not measured: phones, and the exact gap between the last camera frame and the card on a real device.
- Revisit if the chain gets longer than about 6 s (then a scene with no card at all is too long) or if cards
  should lead the camera on purpose.
