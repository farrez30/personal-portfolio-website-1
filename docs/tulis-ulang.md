# Rewrite to SvelteKit and Rust: plan

Decisions: ADR 0047 (rewrite), 0050-0056 (stack and plan); 0052 supersedes the Worker part of 0045. Board with options, research and sources:
`D:\projects\ayam\_referensi\portofolio-arah\tulis-ulang\index.html`. Baseline runs and the measuring script:
`..\tulis-ulang\baseline\` (`ukur.mjs`, `tabel.mjs`, raw Lighthouse JSON).

## Baseline to beat (production b362aef, 3 Dec 2026, median of 3, cold cache)

| Page | Score | LCP ms | TBT ms | CLS | KB | JS KB |
|---|---|---|---|---|---|---|
| Home, Light (`/en`) | 45 | 3,950 | 2,391 | 0.297 | 1,918 | 344 |
| Home, Immersive (`/en`) | 39 | 3,129 | 5,857 | 0.714 | 714 | 569 |
| Project (`/en/proyek/viralytics`) | 83 | 2,742 | 494 | 0 | 477 | 344 |

JS budget for Home, Immersive: the baseline was 569 KB. Farrez raised it to 573 KB on 26 Dec 2026 (ADR 0073: village plaza and seven carriers).

World ready (`stasiun:siap`): 1,810 ms desktop; 29,639 ms on a phone profile (CPU 4x, 1.6 Mbps, 150 ms RTT,
software WebGL). Lighthouse 12 mobile, simulated throttling, headless Chrome on Farrez's PC; compare only runs
from the same script on the same PC.

Findings that do not need the rewrite: the music player jumped from where the server drew it to its
real place after hydration (0.297 on the Light home, all of it; fixed 4 Dec 2026 by hiding it until
placed). The Immersive 0.714 also had a second cause in the same frame: the hero was drawn short and
grew to 230vh once `HeadlineGulir` set `data-gerak` after hydration (0.54 left on desktop after the
player fix; fixed 4 Dec 2026 by setting `data-gerak` on `<html>` in the pre-paint script). 1.4 MB of the Light home is project illustrations loaded eagerly; the
Immersive home downloads about 2 MB of audio before the world is ready on mobile.

## Slices

| # | Slice | Done when |
|---|---|---|
| 0 | Scaffold `web/` (SvelteKit 3, adapter-vercel 7, Paraglide) and `crates/`; second Vercel project, noindex | shell deploys in both locales |
| 1 | Light version and shell, project and architecture pages, lab hub, contact | Light home beats baseline |
| 2 | Rust API on ayam-pod (ADR 0052, 0053): Axum + sqlx, Tunnel hostname, bank guest codes, visitor events, Google login proxy spike for Sveltia (`api_root`) | bank zone login works; spike answers the `api_root` question |
| 3 | Content to JSON, Sveltia at `/admin` through the Google login proxy (ADR 0051) | an admin edit shows after deploy |
| 4 | Immersive: Svelte host for the shared 3D modules, story text, chalk hints, music player | world ready at or under baseline |
| 5 | Zone rewrites and redirects in `vercel.json` | every old URL answers 200 or a redirect |
| 6 | Tests (pure modules as is, components in Vitest) and the baseline gate in CI | green |
| 7 | Cut-over (ADR 0066, replaces the alias plan of 0055): self-host `web/` on ayam-pod, switch the tunnel port; merge 3D branches, move shared folders into `web/` | production measured, rollback rehearsed |
| 8 | Archive `/arsip/cd` ported (ADR 0056) | old project can retire |
| 9 | Chat agent (ADR 0045-0049) on the new stack | separate project |

## Status

**Slice 0, `web/` part: done 4 Dec 2026** (`crates/` is slice 2's session). SvelteKit 3.4, Svelte 5.60,
adapter-vercel 7.0, Paraglide JS 3.2 (JS with JSDoc, like the rest of the repo). Vercel project
**`farrez-web`** (`prj_dJ06pGVCPxEEdbL4cvtZWE7F5t4G`, team farrez30s-projects, Node 24.x, Git-connected,
no Vercel Authentication so the `*.vercel.app` URLs are public and rely on noindex). It builds from the
repo root, not with Root Directory `web`: Vercel checks the Root Directory before the Ignored Build Step,
so every branch without `web/` failed and put a red "Vercel – farrez-web" check on other sessions' PRs.
Settings now: Ignored Build Step `if [ -d web ]; then exit 1; else exit 0; fi`, install
`npm ci --prefix web`, build `npm run build --prefix web` then copy `web/.vercel/output` to
`.vercel/output` (Build Output API), framework "Other". Move back to Root Directory `web` once every open
branch contains `web/`.
Production URL after the first merge to `master`: https://farrez-web.vercel.app. Every page carries
`<meta name="robots" content="noindex, nofollow">` and `X-Robots-Tag: noindex, nofollow`. How it is put
together: `web/README.md`. The old project `farrez-cstz` and its alias were not touched.

Open items from slice 0:
- The Ignored Build Step only checks that `web/` exists, so every push on a branch with `web/` builds both
  projects. Narrow it to changes under `web/`, `messages/`, `app/globals.css` and the shared component
  folders if build minutes run short.
- `web/project.inlang/settings.json` loads the message-format plugin from jsDelivr at build time, pinned
  to 4.6.3; a jsDelivr outage fails the build.

**Slice 1: done 4 Dec 2026** (PR #207). Light home, project page, architecture page with the live
diagram, lab hub, and the brief contact form (`Kontak.svelte`, ported but mounted only once slice 4 has
the Immersive home) in `web/`. How it reads content, styles, icons and images: `web/README.md`.

Measured with the baseline's A/B script (`ab.mjs`, Lighthouse 12.8.2 mobile, simulated throttling,
production and the preview alternated in one Chrome session on Farrez's PC). Production had already
lost its 0.297 CLS to the player fix, so it is shown as measured that day too:

| Page | Baseline 3 Dec | Production 4 Dec (A) | Svelte preview (B) |
|---|---|---|---|
| Light home `/en`, median of 5 | 45, LCP 3,950, TBT 2,391, CLS 0.297 | 66, LCP 3,029, TBT 2,209, CLS 0.002 | **86, LCP 2,217, TBT 489, CLS 0.009** |
| Project `/en/proyek/viralytics`, median of 3 | 83, LCP 2,742, TBT 494, CLS 0 | 84, LCP 2,313, TBT 601, CLS 0 | **99, LCP 1,600, TBT 56, CLS 0** |

Raw runs: `_referensi/portofolio-arah/tulis-ulang/baseline/slice-1-4des/`. Full-page screenshots of
8 pages at 1440 and 412 px, old against new, matched in height except the home's client list; no console
errors on either side.

Known gaps after slice 1:
- Content comes from `content/*.js`, not Payload, so clients hidden in the CMS still show on the new
  home (Masaya Food, SayChick, Success Career, StudentChanges!, Rumah Sehat Terasol, Tumtim). Slice 3.
- The bar has name, language and theme only; the mode switch, motion pause, sound and hints come with
  slice 4. `/arsip/cd` (slice 8) and `/lab/flash-sale/*` (slice 5) do not exist on the new site yet.
- Pages are rendered per request (`X-Vercel-Cache: MISS`); prerendering or ISR is left until the CMS
  content path of slice 3 is known.
- `npm run check` reports 43 errors, all in old-site files imported by path (`content/`, `components/`),
  none in `web/src`.

**Slice 4: done in code 4 Dec 2026** (PR #208). `web/src/lib/imersif/` ports DuniaV5, CeritaV5 +
KartuBabak + ZoomGlobe, ModulLab, Gerbang + HeadlineGulir, Klien, PemutarMusik and Pembuka; the bar gets
the mode switch, motion pause, sound toggle and hints button (`web/src/lib/komponen/`). The world modules
are imported by path through `bersama.js` and were not changed. The home `/` now holds both layouts and
`html[data-mode]` picks one, as on the old site: the mode lives in `web/src/lib/mode.svelte.js` (same
`pilihModeAwal`, pre-paint script in the layout), and the player and hints sit in the layout.

World ready, the baseline's `ukur.mjs` world part unchanged but with old and new alternated in one Chrome
session (median of 3; both built locally because Vercel hit the Hobby limit of 100 deployments a day:
old = `next build --webpack` + `next start`, gzip; new = `vite build` + `vite preview`, no compression):

| | stasiun:modul | stasiun:siap | KB until ready |
|---|---|---|---|
| Baseline 3 Dec (production) desktop / phone | 1,245 / 16,220 | 1,810 / 29,639 | 1,708 / 2,761 |
| Old home, first run (vs the route), local, desktop / phone | 2,031 / 13,031 | 2,913 / 19,035 | 510 / 740 |
| New `/en/imersif` route (first run), local, desktop / phone | 884 / 7,938 | 1,792 / 15,827 | 484 / 484 |
| Old home `/en`, second run, local, desktop / phone | 1,519 / 15,219 | 2,036 / 22,661 | 741 / 509 |
| **New home `/en`, second run, local, desktop / phone** | **768 / 8,216** | **1,348 / 14,383** | **334 / 332** |

The phone runs spread widely (new home: 7,842 / 14,383 / 21,839 ms; old home: 20,771 / 22,661 /
22,905 ms), so the phone medians say "not slower, under the baseline", not "twice as fast".

No audio loaded before ready in either local run (the baseline counted 1.2 to 2 MB of music), so compare
the local rows with each other; the production measurement is still due once deployments run again.
Frame checks (CDP screencast, no reduced motion) of seven camera moves and their text cards matched the
old site, including ADR 0059 (straight to the closing scene: card at 5,096 ms old, 5,146 ms new). The
client ring was compared at 17 scroll positions (same front disc at each). Scripted checks of the hints,
project panel, bar controls, mode switch both ways and client dialog give identical results on both sites.

Known gaps after slice 4:
- Not measured on Vercel yet (deployment limit); the Kontak helix (3D) is still missing.
- Found in both versions, not changed: the project panel measures the locker position before
  `showModal()`, so `--dx/--dy` are relative to the window corner (about 876 px on 1280x800); short chains
  inside the office (e.g. to "kebiasaan" or "ramai") let the card in after about 150 ms while the camera
  still moves (not traced; likely the chain flag is set after the card has settled); and one move inside the
  office passes through a full-screen red frame (about 1.9 s into the straight jump to the closing scene).

## Slice 2 status (4 Dec 2026)

Done. `crates/api` runs on ayam-pod as `portofolio-api.service` (127.0.0.1:8787), reached only through
`portofolio-tunnel.service`, a Cloudflare quick tunnel (ADR 0060: no domain yet, so no WAF rule and the address
changes when that service restarts). Data in Neon `portofolio-api` (Singapore), role `portofolio_api` with table
grants only. `/api/bank/masuk` and `/sesi` on the Next site forward to it when `BANK_API_ASAL` is set.

- Endpoints: `GET /health`, `POST /bank/masuk`, `GET /bank/sesi`, `POST /bank/keluar`,
  `POST /pengunjung/peristiwa|persetujuan|hapus`.
- Operate on the server: `~/portofolio-api/pasang.sh pasang|env|migrasi|kode-bank|alamat` (`crates/api/deploy/`).
  New guest code: `npm run bank:kode -- -Nama <name>`. Current tunnel address: `pasang.sh alamat`; when it changes,
  update `BANK_API_ASAL` on Vercel (`farrez-cstz`, production) and redeploy.
- Build off the VPS: `rust:1.100-bookworm` in Docker on the PC with `SQLX_OFFLINE=true`, copy the binary with scp,
  then `pasang.sh pasang`. Migrations run once with the owner URL (`pasang.sh migrasi`, URL on stdin).
- Spike answer (ADR 0051): Sveltia honours `api_root`; the proxy must serve `/api/v3` and `/api/graphql`.
- Left for later slices: owner login through Google (slice 3, replaces the Payload session check), named tunnel
  and WAF rule once a domain exists, uptime check and front-end fallback message (ADR 0052).

## Slice 3 status (7 Dec 2026)

Done in code, not yet closed: **the "an admin edit shows after deploy" test is blocked on the login proxy**
(Google OIDC plus GitHub App token, in `crates/api`, Farrez's e-mail and GitHub App key). What exists:

- `web/content/{situs,klien,proyek}.json` hold the editable fields, seeded from `content/*.js` (a test
  asserts the merged result equals the old content until someone edits). Merge rules and fallbacks:
  `web/src/lib/konten.js`; both layouts read the merge. `tampil: false` is how a client or project is hidden
  (what Payload's "hidden" did); nothing is hidden at the start because Payload's current flags were not read.
- `/admin` serves Sveltia CMS 5.3.0 (the spike's version) and `/admin/config.yml`, pointing `api_root`,
  `base_url` and `auth_endpoint` at `ADMIN_API_ASAL`; 503 with a clear message while it is unset.
- Proven locally: editing `situs.json` changed the e-mail on `/en`; `/admin` and `/admin/config.yml` answer
  200 with the env set and are not redirected to `/en/admin`.
- Not proven: Sveltia signing in and saving through the proxy (needs the proxy), and Sveltia's reading of
  `permissions.push` with a real installation token (ADR 0051 consequence). Text in `messages/*.json` and
  the project pages (`buklet`, `arsitektur`) are not in the CMS yet; the architecture data is code.
- To finish: the proxy serves `/api/v3` and `/api/graphql` and `GET /auth`; set `ADMIN_API_ASAL` on
  `farrez-web` (production); edit one value at `/admin`; check the commit lands on `master` and the deploy shows it.

### Slice 3, proxy built (8 Dec 2026)

The proxy is in `crates/api/src/admin/` (guide, rules and per-screen setup: `docs/admin-proxy.md`). Proven with
fake Google and fake GitHub servers on local ports (unit tests plus `crates/api/tests/admin.rs`, no database):
login with the email allowlist, state, nonce and PKCE, session expiry and tampering, installation-token exchange
(RS256 JWT verified by the fake GitHub), cache and one retry on 401, header allowlist, REST and GraphQL
policy (repo, branch, content folders, traversal, mutation shape), `Co-authored-by`, and `permissions.push`.
Not proven until real credentials exist: Google and GitHub live, the popup keeping `window.opener` after the Google
hop, and Sveltia's own calls beyond what its 5.3.0 source shows. Blocked on a stable API hostname (the quick tunnel
address changes, Google needs a fixed redirect URI) and on the Google client and GitHub App.

## Slice 5 status (7 Dec 2026)

Done in code (ADR 0065, not `vercel.json`: Farrez chose ayam-pod as the host). `web/src/lib/zona.js` plus a
`zonaLama` handle in `hooks.server.js`: `/lab/<zona>/...` and `/bank/...` are proxied to the zone projects (rules
from `content/lab.js` and `content/bank.js`), `/lab/<zona>` redirects to the hub, `/en|id/v5` redirects (308) to the
home, `/en|id/contoh-lapisan` to the home (307), `/api/bank/{masuk,sesi,keluar}` forward to the Rust API
(`web/src/lib/server/bank.js`). `web/src/lib/url-lama.test.js` reads the old `app/` tree and fails on any old URL
that is neither a route, a hook rule nor a listed gap.

Gaps, on purpose: `/arsip/cd` (slice 8), `/api/izubot/*` (slice 9), `/api/google/*` and Payload REST (retire with
Payload). `/api/bank/sesi` answers guests only until the owner login exists. Not proven: the zone proxy against the
real zone projects (tests use a fake `fetch`), and anything on ayam-pod (the build still uses adapter-vercel).

## Slice 6 status (8 Dec 2026)

Done in code: `.github/workflows/web.yml` runs on PRs that touch `web/`, `content/`, `messages/`, shared
components or the workflow (not drafts, not `jalur-cepat`, `concurrency` cancels older runs, 20 min cap, no run on
push to `master`): `npm ci`, `npm test` (Vitest, `render.test.js` and `imersif.test.js` already render the
components per locale), `npm run build`, `vite preview`, then the baseline gate `web/scripts/gerbang/gerbang.mjs`.

**Why the gate is not Lighthouse.** The baseline table was measured on Farrez's PC and the plan itself says to compare
only runs from the same script on the same PC; a shared GitHub runner changes score, LCP and TBT by CPU load, so a
Lighthouse gate there would either flake or need limits loose enough to catch nothing. The gate measures what does not
depend on machine speed, in Chrome with a cold cache and a fresh context per run, median of 3: transfer KB, JS KB,
request count, CLS, console errors, failed requests, document status, and for the Immersive home that
`stasiun:siap` is reached. Limits are in `web/scripts/gerbang/anggaran.json`: bytes and JS may not exceed the baseline
row, CLS must stay under 0.1 (stricter than the baseline's 0.297 and 0.714). Score, LCP, TBT and world-ready time are
still measured with `ab.mjs` on the PC before the cut-over (slice 7). No new dependency: Chrome is driven over the
DevTools Protocol with Node's built-in `WebSocket`; the runner's `google-chrome` is used.

First local run (Chrome on Farrez's PC, `vite preview`, no compression, so bytes are an upper bound against the
gzipped baseline): Light home 1,764 KB (limit 1,918), JS 229 (344), CLS 0; Immersive home 1,007 KB (1,708) to world
ready, JS 452 (569), CLS 0.074; project page 303 KB (477), JS 211 (344), CLS 0; all with 0 console errors and the
world ready. Proof the gate is not blind: with limits cut to 100 KB and 10 KB JS, and with `/en/proyek/tidak-ada`,
it exits 1 and names each breach; with the server down (status 0) or a missing budget file it exits 1 as well; 30
unit tests in `gerbang.test.js` cover the same with broken data.

Not proven: the first run on a GitHub runner (Chrome path, WebGL under SwiftShader, timing). If the Immersive
world-ready check flakes there, drop its `dunia` flag in `anggaran.json` before loosening any byte limit.

## Slice 8 status (8 Dec 2026)

Done in code (ADR 0056, option 2): `/arsip/cd` in `web/src/routes/arsip/cd/`, with the React wrappers ported to
`web/src/lib/arsip/`: `DuniaCd` (shop world and CD loader), `CeritaKerja` (GSAP text), `Rak` and `Sampul` (Light grid
with the album dialog), `RakGulir` and `Panggung` (Immersive 3D rack with keyboard controls), `Hologram` and `Helix`.
The plain modules of `components/dunia/` and `components/imersif/` are imported by path and not changed; the only
change outside the ports is the `@` alias in `web/vite.config.js` (they import `@/content/...`), seven more icons
in `ikon.js` and an optional `judul` in `Gerbang.svelte` (the archive uses the two-part UI headline).

Checked in the browser pane against the live site: Light has the same 10 chapters and 13 albums as production;
Immersive reaches world ready (all `dunia:*` marks), shows the story text over the world, the 3D rack with its
buttons, and opening an album sets `#/<slug>/buka` and shows the panel; the Light album dialog opens and closes; no
console errors. Tests: 360 in total, with new ones per ported component (render per locale, pure helpers, one
mutation round on `Panggung`). `/arsip/cd` is no longer a gap in `url-lama.test.js`.

Not proven: motion frame by frame (GSAP scrub, the world camera moves) against the old site; the 3D rack still
reads `content/proyek.js` through the old `@/` import, so a CMS edit shows in the 2D pages and not on the 3D covers
until slice 7 moves the shared folders; the Light-mode `--p` motion replaces the `motion` library's `scroll()` with
a scroll handler (not compared); the archive is not in the CI gate budget (`anggaran.json` has only the baseline
pages).

## Slice 9 status (8 Dec 2026)

Done in code: the Izubot chat (ADR 0045-0049, 0057, 0061, 0064) on the new stack. `web/src/lib/izubot/Izubot.svelte`
(the chalk robot: launcher, transitions, drag, activities, going home) and `Obrolan.svelte` (the chat panel: session,
Turnstile, SSE answers, thumbs, "get to know me", clearing), mounted in `+layout.svelte`. The plain modules in
`components/izubot/` and its CSS are imported by path and not changed. The site route `/api/izubot/{sesi,tanya,umpan,
kenal,hapus}` is `web/src/lib/server/izubot.js`: it forwards to the Rust API through `lib/izubot/api.js` (same module as
the old site: Origin check, 4 KB body cap, proxy key, visitor IP, session header shape check) and streams SSE without
buffering. The Turnstile site key is read when the server runs (`TURNSTILE_SITE_KEY`, or the old
`NEXT_PUBLIC_TURNSTILE_SITE_KEY`) and reaches the page through `+layout.server.js`; only the Cloudflare test key
is used when it is empty in dev.

Checked: the launcher, Izubot coming out, the chat panel with its icons and suggestions in the browser pane, no console
errors; with a fake API behind the real SvelteKit server, JSON passes with the proxy key, a four-event SSE stream arrives
event by event, a foreign Origin answers 403, an unknown action 404 and GET 405. Tests: 442 in total (45 new for the
panel, 17 for the robot, 14 for the route and key, one `it.fails` that pins a CRLF split-chunk bug in the old `sse.js`,
which the Izubot server does not trigger because it writes LF).

Not proven: Turnstile in a real browser session (the pane could not load the Cloudflare widget, so the panel showed its
"could not check this browser, try again" state), a full answer from the real API and model, motion frame by frame (the
transitions and activities were read from code, not compared with the old site), dragging and throwing the robot.

## Slice 7 status (8 Dec 2026): rehearsed, then cut over

Farrez chose self-hosting on ayam-pod (ADR 0066); nothing was moved. `deploy/web/` builds `web/` with adapter-node
(`ADAPTER=node`, plain JS output, no `node_modules` on the server), installs it as `portofolio-svelte.service` on
`127.0.0.1:3211` beside Next on `:3210`, and switches a hostname between them with
`pasang.sh alih next|svelte uji|prod`. Rehearsal hostname: `uji.farrez.dev` on its own tunnel `portofolio-uji`
(production tunnel untouched; `alih ... prod` refuses without `IZIN_PROD=ya`). Steps, rollback and who serves what:
`deploy/web/README.md`. `INDEKS=1` turns the noindex off; without it every page stays noindex.

Measured 8 Dec 2026 with the baseline's `ab.mjs` (Lighthouse 12.8.2 mobile, simulated throttling, A = `farrez.dev` Next,
B = `uji.farrez.dev` SvelteKit, alternated in one Chrome session, median of 3; the PC was shared with other sessions, one
light-home run had benchmarkIndex 293 and one 911, so read the scores as a direction, not to the point):

| Page | Baseline 3 Dec (Vercel) | Next on ayam-pod (A) | SvelteKit on ayam-pod (B) |
|---|---|---|---|
| Light home `/en` | 45, LCP 3,950, TBT 2,391, CLS 0.297 | 49, LCP 4,802, TBT 3,125, CLS 0.002 | **68**, LCP 4,500, TBT 349, CLS 0.002 |
| Immersive home `/en` | 39, LCP 3,129, TBT 5,857, CLS 0.714 | 43, LCP 4,602, TBT 5,861, CLS 0.074 | **46**, LCP 3,612, TBT 4,274, CLS 0.074 |
| Project `/en/proyek/viralytics` | 83, LCP 2,742, TBT 494, CLS 0 | 70, LCP 3,496, TBT 884, CLS 0 | **86**, LCP 3,021, TBT 210, CLS 0 |

Raw runs: `_referensi/portofolio-arah/tulis-ulang/baseline/slice-7-8des/`. B beats A on every row. Against the 3 Dec
baseline, score, TBT and CLS are met everywhere, but **LCP is not**: Light home 4,500 against 3,950 and project 3,021
against 2,742. The Next site shows the same rise on ayam-pod (4,802 and 3,496), so it is the move from Vercel to the
Jakarta VPS behind Cloudflare, not the rewrite; HTML time to first byte through the two tunnels is the same (0.2 to
0.6 s, five alternated requests each). ADR 0055's gate ("every median matched or beaten") therefore fails on LCP as
written and needs Farrez to restate it as A against B on the same host. World ready (`stasiun:siap`) was not re-measured
on ayam-pod.

Every old URL: 67 requested on both hostnames, 62 identical. The five differences: `/` answers 200 without a
`Sec-Fetch-Dest: document` header (curl, crawlers) where Next answers 307 to `/en` (browsers get 307 on both);
`/en/contoh-lapisan` is a 307 to `/en` by ADR 0065 where Next serves the page; `/admin` and `/admin/config.yml` are 503
until the login proxy exists; `/musik` is 404 where Next redirects to `/en/musik`, which is also 404. The Izubot API
path answers identically on both (`sesi` with a fake Turnstile token: 403 `turnstile` from the Rust API; `tanya` with
no session: 401; unknown action 404; no Origin 403). The `TURNSTILE_SITE_KEY` env is the one Next has baked in.

Rollback rehearsal on `uji.farrez.dev` (production config checksum identical before and after): to Next in 2.8 s, back
to SvelteKit in 2.4 s, each proven from the public address; a target that answers 200 but is not the right framework
is detected and the config restored (22 s); `prod` without `IZIN_PROD=ya` exits 3 and changes nothing.

**Cut-over done 8 Dec 2026 (Farrez's go in the session): `farrez.dev` and `www` answer from SvelteKit (`:3211`, release
`20261208-1145-93b95250ce11`, `INDEKS=1`). Rollback: `IZIN_PROD=ya bash ~/portofolio-svelte/pasang.sh alih next prod`.**
Open after the cut-over (the gaps Farrez accepted):
- `/admin` is live (8 Dec 2026, evening): the Rust proxy serves the Google login (`api.farrez.dev/auth`), `ADMIN_*` are set
  on the server and `ADMIN_API_ASAL` on SvelteKit. Proven from the public address: `farrez.dev/admin` and `/admin/config.yml`
  200, `api.farrez.dev/auth` 302 to Google, and with the one allowed Google account two saves of `situs.json` landed on
  `master` as `farrez-portofolio-cms[bot]` commits (aced45e then 2799770, the second restoring the first). One gap: a
  save on `master` does not redeploy the site by itself; production is still shipped with `deploy/web/kirim.sh`.
  Payload's admin stopped answering on farrez.dev at the switch, and the Payload hidden-client flags were never read, so
  hidden clients show on the new home.
- Production Lighthouse (A = Next :3210 and B = SvelteKit :3211, both through farrez.dev tunnel, median of 3, same hour):
  light home 73 / LCP 4,528 / TBT 234 against **72** / 4,716 / 226; immersive 48 / 3,376 / 4,549 against **48** / 3,363 /
  3,894; project 82 / 3,162 / 212 against **84** / 3,107 / 214. Within noise (benchmarkIndex 1,600 to 1,720), so on the
  same host the two sites are equal on these runs. `stasiun:siap` was not re-measured.
- Owner session for `/bank` (guests only), the Kontak helix, and the Izubot chat flow itself (needs a real Turnstile
  pass by a person; only the API path was exercised).
- Motion frame by frame against the old site for the archive and the chat (slices 8 and 9) is still unchecked.

## Rules while both sites live in this repo

- `components/stasiun/*.js`, the plain modules in `components/pembuka/` and `components/musik/` stay free of
  React, Next and `@/` imports: the new site imports them by path.
- A change to DuniaV5, KartuBabak or ModulLab is made in the React and the Svelte version.
- New ADRs for the rewrite go in `docs/decisions/` as usual.
