# 0061. Coret ships in the current Next.js site now, as a launcher in the bottom-right corner

- Date: 2026-12-04
- Status: Accepted. Amends the first consequence of ADR 0057 (the mascot lives in the SvelteKit front end).

## Context
ADR 0057 placed Coret in the SvelteKit front end (ADR 0047), which is still in preview (ADR 0055). Farrez asked on
4 Dec 2026 to enrich the sleep variations and activities and, once done, to put Coret on the portfolio. The live site
is still Next.js. The board now has 65 activities in 30 families (10 sleep variations), sources in
`_referensi/portofolio-arah/maskot/riset-idle.md`.

## Options considered
1. Ship now in Next.js as a client component; port to SvelteKit later. The engine, activities and drawing are plain
   ES modules, so the port is only the thin component (about 200 lines).
2. Wait for the SvelteKit front end to reach parity. Nobody sees Coret until then.
3. Ship in both now. Two components to keep in step while SvelteKit is still moving.

## Decision (decided by: Farrez)
Option 1, chosen in the session's structured question ("Next.js sekarang").

## Reasoning
Drafted by the agent from Farrez's words, not corrected: "Visitors meet Coret now; moving the small component to
SvelteKit later is cheap."

## How it behaves (from ADR 0049 and 0057)
- A 44 px launcher (small Coret face) in the bottom-right corner; the music player keeps the bottom-left. Hidden during
  the intro overlay, lifted in the closing world section where the globe zoom button sits.
- Coret comes out when called, or greets once per visit after 25 s of reading (sessionStorage) and goes back after
  12 s if nobody touches him. Closing once is remembered (localStorage) and stops the greeting on later visits.
- The site's pause-motion button stops his loop; reduced motion shows one still pose and the entrance is a fade only.
- Ink version on the light (cream) theme, chalk on dark. Eyes follow the mouse; props face him.
- The spring engine and the 65 activities load only when he first comes out (dynamic import).
- Each frame patches only the SVG attributes that changed (`components/coret/tempel.js`) and re-parses with innerHTML
  only when the element structure changes (checked identical to innerHTML over 32,700 frames). If drawing averages
  over 0.8 ms, the picture updates every second frame while the springs still step every frame.
- Measured in headless Chrome, 375 x 812, production build, Coret's frame callback: median 0.3 ms, mean 0.5 ms at
  full CPU; median 0.3 ms, mean 1.1 ms, p95 4.5 ms with 4x CPU throttling (spikes include GC and a software-rendered
  3D world on the same thread). The spring engine and activities are a 27.9 KB gzip chunk loaded on first appearance.

## Consequences
- The SvelteKit port copies `components/coret/*.js` unchanged and rewrites only `Coret.jsx`.
- Labels are local `{ id, en }` like the pause button; the other three locales fall back to English until the CMS
  migration for new message keys is worth doing.
- Still unchecked: feel on a real mid-range phone, and the swap test with three lay people.
- Revisit if the overlay costs more than about 1 ms per frame on a mid-range phone (unchanged from ADR 0057).
