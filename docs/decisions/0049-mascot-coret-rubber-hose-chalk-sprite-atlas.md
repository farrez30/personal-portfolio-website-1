# 0049. Mascot: Coret, a 1930s rubber-hose chalk creature drawn from one sprite atlas

- Date: 2026-12-03
- Status: Superseded in part by ADR 0057 (form and animation technology)

## Context
The chat agent gets a mascot in the spirit of Miss Minutes from Loki, but original. The board is in
`_referensi/portofolio-arah/maskot/` (decision note `maskot-keputusan.md` in the shared notes). Character copyright
protects a distinctive combination, not a style (DC Comics v. Towle, 9th Cir. 2015); the rubber-hose idiom itself
comes from 1920s-30s cartoons.

## Options considered
Concepts: Coret (chalk doodle from the hint system), Nota (agent's pick, 8/10) and others. Styles: rubber-hose 1930s
or ligne claire. Tech: sprite atlas with our own state machine (8/10) or Rive (5/10, about 403 KB runtime, 80x the
CPU per frame in the side-by-side test).

## Decision (decided by: Farrez)
Coret in 1930s rubber-hose style, thin single-line chalk arms and legs, round hands without cuffs, drawn from one
sprite atlas: a canvas in the Light version and a three.js Sprite in the Immersive world.

## Reasoning
Concept and style, Farrez's words: "Most playful". Tech, drafted by the agent from his words, not corrected:
"Seen side by side, the flipbook is smooth enough for chalk, without a 403 KB runtime."

## Consequences
- Swap test with three lay people before launch; no gloves, boots, clock face or southern-accent persona.
- An ink version for the cream background.
- Shows up when called, at most one proactive nudge per visit, one click hides it and the choice is remembered,
  pausable, fade-only with reduced motion.
