# 0057. Mascot Coret as a chalk bot, moved by our own spring engine in an SVG layer

- Date: 2026-12-04
- Status: Accepted. Supersedes the form and the animation technology in ADR 0049.

## Context
ADR 0049 chose Coret as a rubber-hose chalk creature drawn from one sprite atlas. On the board
(`_referensi/portofolio-arah/maskot/`) Farrez kept refining it on 3 Dec 2026: thin one-line arms and legs, then a
boxy bot head with a wobbly antenna and a screen face, and motion that has to feel "like Miss Minutes: smooth,
seamless, springy". A flipbook atlas cannot give that, and Rive adds a runtime of about 403 KB.

## Options considered
1. Sprite atlas with our own state machine (ADR 0049): about 54 KB, frame-based, stiff between poses.
2. Rive: smooth, but a 403 KB runtime and about 80x the CPU per frame of the atlas in the side-by-side test.
3. Our own spring engine drawing SVG, as a layer above the page in both Light and Immersive (0.4-0.5 ms per frame,
   no library). Reference code: `maskot/demo/pegas.js`, `maskot/tokoh.js` (`coret1930`), `maskot/demo/aktivitas.js`.

## Decision (decided by: Farrez)
Option 3. Coret is a chalk bot head without a body, 1930s rubber-hose limbs as single thin lines, two-segment arms
driven by hand targets, three hand shapes, 17 activities with coloured props, 9 expressions, and zero-g sleep.

## Reasoning
Farrez's words on the result: "Nah, seperti ini mantap". Drafted by the agent from his words, not corrected:
"Our own spring gives Miss Minutes-like smooth motion without an extra runtime."

## Consequences
- The mascot lives in the SvelteKit front end (ADR 0047) as an overlay, not as a three.js Sprite in the world.
  Amended by ADR 0061: it ships in the current Next.js site first, and the SvelteKit port follows.
- Reduced motion: no spring, fade only; the site pause button also stops the idle breathing.
- Still unchecked: feel on a real phone, and the swap test with three lay people before launch.
- Taste recipe for future character work: `kit/references/selera-gerak-karakter.md` in ai-farrez (PR #129).
- Revisit if the overlay costs more than about 1 ms per frame on a mid-range phone.
