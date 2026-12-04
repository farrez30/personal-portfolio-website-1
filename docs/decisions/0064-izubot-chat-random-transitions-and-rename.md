# 0064. Izubot: the chat, a random pool of entrances and exits, and the rename from Coret

- Date: 2026-12-04
- Status: Accepted. Renames the mascot of ADR 0049, 0057 and 0061; builds the chat of ADR 0045, 0048 and 0052.

## Context
Coret shipped as a launcher and a moving mascot (ADR 0061) but had no chat form, its entrance and exit were a
220 ms scale-and-fade, and it reacted to nothing. Farrez asked for unique, funny transitions, the chat itself,
and reactions that fit the context or come at random. The backend was decided in ADR 0052 and 0060.

## Options considered
Transitions, shown on a board with the real spring engine (`desain/coret-transisi/`): A drawn in chalk then
erased (agent's pick, 8/10), B launched by a spring (7.5/10), C a chalk hole (7/10).
Rust HTTP client: reqwest + futures-util (recommended), hyper-util + hyper-rustls, or no client (LLM from Vercel).
Security harness: deterministic in CI with a fake LLM plus a manual live run (recommended), live in CI, live only.
Name: keep Coret (agent 8/10), Yambot (6/10), Izubot (5/10). Scope: display name only (recommended) or all code.

## Decision (decided by: Farrez)
- Transitions: none of the three alone. In his words: "Tidak melulu harus transisinya itu menggambar dan menghapus
  portal ... bisa jadi lewat bubble pop atau berpindah, atau keluar per lontar atau gabungan dari semua ... atau
  terkadang juga bisa aja melayang ... atau lingkaran tempat dia bersemayam itu jadi semacam kendaraan". Built as
  eight directions picked at random with context weights and no repeat of the last two: chalk portal, hatch and
  erase, spring, bubble, surfing disc, propeller float, teleport beam, chalk hole (`components/izubot/transisi.js`,
  motion notes in `desain/coret-transisi/gerak.md`).
- reqwest + futures-util; promptfoo deterministic in CI plus a manual live run.
- Name: "Izubot", everywhere including code, storage keys, API routes and tables. The chalk-scribble component
  `web/src/lib/komponen/Coret.svelte` and words like `CoretKapur` are not the mascot and keep their names.
- Dragging and the trip home, also asked by Farrez: Izubot can be picked up by the antenna, hangs limp or squirms
  like a kitten, can be shaken or thrown, and after about 8 s on the floor goes home by one of 16 generic ways
  (`seret.js`, `pulang.js`, research in `desain/izubot-transisi/riset-diseret.md` and `riset-pulang.md`).

## Reasoning
Transitions: Farrez's words above. Dependencies, harness and name: Farrez chose without a stated reason. Drafted
by the agent from his choices, not corrected: "Use the standard client the Rust ecosystem already relies on; test
that an obeyed injection stays harmless on every PR without putting an LLM key in GitHub; and give the bot a
name of my own."

## Consequences
- Visitors who closed Coret before (`coret:tutup` in localStorage) see Izubot greet once more, because the storage
  keys changed with the name. Accepted as part of the rename.
- The agent's rating of the name is recorded: the chalk link that "Coret" carried is gone; the character itself
  (chalk bot, rubber-hose limbs) is unchanged.
- Every frame of every direction must pass the contact-sheet check (rule "periksa adegan per adegan"); tests lock
  continuity (no jump at the start or end, the launcher replica sits exactly on the 44 px button on desktop and
  phone).
- Revisit the weights if one direction proves annoying, or if any direction costs more than about 1 ms per frame
  on a mid-range phone.
