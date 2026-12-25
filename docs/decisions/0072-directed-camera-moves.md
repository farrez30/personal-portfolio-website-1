# 0072. Directed, ad-like camera moves

- Date: 2026-12-26
- Status: Accepted. Replaces the single slide inside the campus (8 and 16 Dec 2026).

## Context
All seven moves between campus buildings had become the same 0.8 s slide. The owner asked for camera
transitions that are "more creative and seamless, like a creative ad". Four directions were rendered
in the real scene (motion blur simulated) and compared on one board.

## Options considered
1. One swoop everywhere: dive toward the canal, wider lens, speed ramp.
2. Follow an object: the camera chases a flying card from desk to desk.
3. Match cut through colour: dive into a red carpet, come out of the next one.
4. Directed: a different move per pair, mixing the three, plus a high jump and a drone chase (chosen).

## Decision
Option 4, 1.3 to 1.6 s per move, and speed ramp plus motion blur on the four large hand-offs too.
Decided by Farrez on 26 Dec 2026 on the board ("D. Disutradarai", "1,3 sampai 1,6 detik",
"Semuanya sekalian").

## Reasoning
In Farrez's words: "lebih kreatif dan seamless ala iklan kreatif". (Drafted by the agent from that
request, not corrected.)

## Consequences
- Order: swoop, card chase, high jump, carpet dive, swoop, carpet dive, drone chase.
- No roll, and a chase only translates the camera: the comfort limits (180 deg/s, 100 degrees per
  move) stay as tests.
- The carpet dive hides its cut behind a red circle that covers the screen for about 0.15 s.
- Motion blur runs only during a move and only on the quality tiers that already blur, so weak
  phones get the paths without the blur.
- Scroll still advances one chapter in 0.8 s, so the camera arrives after the text card.
- Revisit if the variety feels restless, or if the wait for the camera bothers while scrolling.
