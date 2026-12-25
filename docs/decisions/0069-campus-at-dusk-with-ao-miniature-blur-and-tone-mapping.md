# 0069. The campus stands at dusk, with AO, miniature blur and tone mapping

- Date: 2026-12-25
- Status: Accepted. Supersedes the "no tone mapping, no extra pass" lines of ADR 0034 and `docs/look-dev/cerita-v5.md` for the campus and city stage. Map, globe and lab are unchanged.

## Context

Farrez found the campus "sangat-sangat jelek" next to what others ship in the browser. Measured on the live site: flat walls, objects that do not sit on the floor (no ambient occlusion, tone mapping off, very bright fill light), boxy buildings, and a grey veil over the hero. The flat look came from our own budget decisions, while the heaviest chapter used 77 of 100 allowed draw calls.

## Options considered

Compared as renders of the same world (same models), plus one not rendered.

1. **B. Daylight model:** warm sun, long shadows, AO, tone mapping, edge blur. Agent score 6/10.
2. **C. Dusk (chosen):** low orange sun, purple sky, warm room lamps, plus B's passes. Agent score 6.5/10.
3. **E. Apple style:** white studio, muted colour, almost no ink line. Agent score 5/10.
4. **D. Remodel the diorama in headless Blender with baked light.** Agent score 8/10, medium confidence; the only option that changes shapes. To be tried on one building after C.

## Decision

C first, then a trial of D on one building. Decided by: Farrez, 25 Dec 2026 ("C dulu, uji D").

## Reasoning

Drafted by the agent from Farrez's words, not corrected: he wants the campus to stop looking plain next to other browser work, and picked the most distinctive of the rendered options, keeping the remodel as the next test.

## Consequences

- One new half-resolution render target and pass for AO (`rtAO`), read before the 2D people are drawn. Miniature blur and tone mapping live in the existing ink shader. Weak phones get neither AO nor blur.
- City dusk (ADR 0042) now starts from the campus dusk and goes down to twilight.
- 2D people are unlit, so their cards are tinted. Their count is unchanged.
- Shapes are still boxes. Revisit with D, or if a real phone cannot hold the frame rate.
