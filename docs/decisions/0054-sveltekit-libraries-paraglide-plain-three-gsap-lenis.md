# 0054. SvelteKit libraries: Paraglide for i18n, plain three.js modules, GSAP and Lenis

- Date: 2026-12-03
- Status: Accepted

## Context
The front end moves from Next.js to SvelteKit (ADR 0047). Today it uses next-intl (en, id; 13 namespaces,
187 keys each), a three.js world made of plain modules behind three React wrappers, GSAP with ScrollTrigger,
Lenis, and Motion in two files (HeadlineGulir and the archive's CeritaKerja). Research on 3 Dec 2026, board
D5-D7: Paraglide JS 3 has an official SvelteKit add-on with URL locale strategy and prerendering; svelte-i18n
is slow-moving; typesafe-i18n is unmaintained since its author died in 2023; Threlte 8 is declarative;
GSAP is free for commercial use including plugins; Motion has no official Svelte API.

## Options considered
- i18n: Paraglide JS 3 (9/10), svelte-i18n (4/10), typesafe-i18n (2/10).
- 3D: plain modules with one Svelte host component (9/10), Threlte 8 (5/10, rewrites about 9k lines).
- Animation: keep GSAP and Lenis, drop Motion (9/10); Svelte transitions with Tween and Spring only (5/10).

## Decision (decided by: Farrez)
Paraglide JS 3, plain three.js modules with a Svelte host, GSAP and Lenis kept and Motion dropped.

## Reasoning
Drafted by the agent from Farrez's choice on the board, not corrected: "Move the code that already works as it
is and change only what is tied to React."

## Consequences
- Messages are generated from `messages/en.json` and `messages/id.json`; ICU plurals become Paraglide variants.
  Text changes need a rebuild, which fits the git-based CMS in ADR 0051.
- URLs keep the `/en` and `/id` prefix; old `de`, `ja`, `nl` paths keep redirecting to `/en`.
- GSAP code runs inside `gsap.context()` in `$effect`, reverted on cleanup; Lenis starts once in the root layout.
- The two Motion uses are rewritten with GSAP or Svelte transitions.
- Revisit Threlte for new, separate 3D pieces, not for the existing world.
