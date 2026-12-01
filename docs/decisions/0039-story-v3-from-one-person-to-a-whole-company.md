# 0039. Story v5, script v3: from one person to a whole company

- Date: 2026-12-02
- Status: Accepted. Supersedes the chapter text and desk props of ADR 0019 (direction G); the camera route, anchors and transitions of ADR 0023, 0037 and 0038 stay.

## Context
Farrez found the direction G chapters (the nightly tally, the scale, the red receipt) hard to relate to, and said the story circled around past projects while his range is much wider: personal tools, small-business apps, marketing, large connected ERP, server resilience and security, and soon IoT. Research and three rounds of scripts are in `_referensi/portofolio-arah/riset-naskah-baru.md` and `naskah-baru/` (v1, v2, v3). Of 31 studio and freelancer sites read, none laid out a plain range from a personal site to enterprise systems in one place, and none grouped by client size.

## Options considered
1. **v3 variant 1.** Three acts as small labels, the long problem lines as titles.
2. **v3 variant 2 (chosen).** Story title "From one person to a whole company", three acts (Build, Connect, Keep running), short capability titles, and the need as the subtitle.
3. **v3 variant 3.** A studio grid: client size as the label, capability as the title, one problem line.

## Decision
Variant 2 with the recommended wording, decided by Farrez on 2 Dec 2026.

## Reasoning
In Farrez's words (paraphrased by the parent session): B is straightforward and to the point, A's subtitles explain the need, and A's title suits B better, so merge them with B leading.

## Consequences
- The ten anchor ids stay (dorongan to penutup), so camera poses, transitions and their tests are untouched. Acts land on moves that already carry the meaning: Build is desks 1 to 3, Connect starts at the shared-screen cut onto desk 4, Keep running starts when the camera leaves the building.
- The homepage hero reads the story title from `content/cerita-v5.js`, not from the CMS text fields, so a stored CMS value cannot hide the new title. The CMS hero fields still drive `/arsip/cd`.
- Desk props are rebuilt (`lantai.js`, `layar.js`): budget phone and planner, profile laptop and phone, cash drawer and wall check-in screen, ad preview and campaign plan, stock and sales screens with a barcode scanner, a ticket and AI desk inside the server room, an action camera and a sensor board labelled SOON. The scale and the red receipt are gone; a red card now flies from desk 1 to desk 2 on the same `ikut` path rules.
- No survey numbers in the chapter text. Capabilities without a project say "Can also be built" or "Coming soon" instead of implying a client.
- Revisit if visitors read the ten desks as a service list, or once a ticketing or IoT project exists to prove those desks.
