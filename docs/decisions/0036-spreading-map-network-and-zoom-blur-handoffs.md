# 0036. Spreading map network and zoom-blur handoffs between scales

- Date: 2026-12-01
- Status: Accepted

## Context
Farrez reviewed the story after 0031 and said three things. The "Start with one branch" beat shows one dot
among many big Indonesian cities, so it reads as arbitrary. The city to country to space handoffs are too
instant, with no zoom or blur, and should work in both scroll directions. (Out of this ADR's scope: the city
layout and a frame-by-frame audit of all objects, which belong to other sessions.)

## Options considered
1. Keep one branch and change only the copy.
2. **Show the whole archipelago and let the network spread after the first branch (chosen).** The copy already
   says "once the results show, it spreads to the rest", so the picture now says the same thing.
3. Show every city at once: loses the "start small" idea.

For the handoffs: (a) lengthen only, (b) lengthen and add a zoom-blur composite (chosen), (c) a cheap CSS blur
over the canvas (no depth, blurs the text and the header too).

## Decision
Decided by Farrez's request on 2026-12-01 (he asked for both changes); reasoning drafted by the agent from his
words, not corrected.

- Map: 21 cities, from Medan to Jayapura, coordinates from Natural Earth (public domain). `susunRute` orders
  them: the first route Jakarta to Surabaya grows over scroll progress k 0 to 0.3, then every other city joins
  nearest-first from Java outward, each linking to the nearest city already connected (Sumatra, Kalimantan,
  Sulawesi, Nusa Tenggara, Maluku, Papua). Route j starts at 0.3 + 0.5 j / (n - 1) and takes 0.2, so the last one
  ends at k = 1. Dots turn grey to red when their route arrives; scrolling back pulls the network in again.
  The globe keeps the connected cities red. `k` now spans scroll 0.08 to 0.7 of the beat (was 0.1 to 0.6).
- Handoffs: city to map 0.9 s to 1.8 s, map to globe 0.3 s to 1.6 s. During the crossfade both frames are drawn
  complete (ink lines included) into their own targets and composited with a radial zoom-blur (old scale 1 to 1.4,
  new 1.4 to 1, blur peaking mid-way, 14 taps). The crossfade weight runs backwards when scrolling back, so the
  effect works in both directions. The crossfade window as a fraction of the duration is unchanged, so the
  alignment of the red dot between scenes (already tested) still holds.

## Consequences
- One more render target (4 total), used only while a handoff is on screen; the composite is 14 taps times two
  textures, full screen, for under a second.
- Short routes get a lower arch so Jakarta to Bandung is not a spike.
- Revisit the blur strength (`KABUR_SILANG`, `ZOOM_SILANG` in `adegan.js`) after a look on a real phone.
- The globe to station zoom (5.5 s) already existed and is unchanged.
