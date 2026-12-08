# web/

SvelteKit version of farrez.vercel.app (ADR 0047, plan in `docs/tulis-ulang.md`). Lives beside the
Next app until cut-over (ADR 0050, 0055) and deploys to its own Vercel project, `farrez-web`
(built with `--prefix web` from the repo root; settings in `docs/tulis-ulang.md`), noindex until it
matches the old site.

```powershell
npm install
npm run dev      # converts ../messages, then vite dev
npm test         # Vitest: messages, locale routing, components, route loads
npm run build    # see the Windows note below
```

- **Text** stays in `../messages/{en,id}.json`. `scripts/pesan.mjs` turns it into Paraglide's format in
  `web/messages/` (not committed) before every dev, test and build: `meta.title` becomes
  `m.meta_title()`, dashes in slugs become underscores, ICU plurals become inlang variants.
- **Locales:** `/en/...` and `/id/...`, always prefixed. `/` picks cookie, then Accept-Language, then
  `en`. `/de`, `/ja`, `/nl` and their subpaths answer 308 to `/en/...` (`src/lib/lokal-lama.js`).
- **Tokens and fonts** come from `../app/globals.css` by path; fonts are self-hosted through Fontsource.
- **Content and styles** are read from the old site by path until cut-over: `../content/*.js` on the
  server only (`src/lib/server/isi.js`, because `situs.js` and `lab.js` read `process.env`), overlaid by
  `content/situs.json`, `klien.json` and `proyek.json` (next bullet), and each
  component imports the old component's CSS file (`../components/ringan/ringan.css` and so on).
  Images, the CV and the lab explainers are served from `../public` (`files.assets` in `vite.config.js`).
- **CMS (slice 3, ADR 0051):** `content/*.json` is what `/admin` (Sveltia CMS 5.3.0) edits, and it
  overlays the old `content/*.js`. Rules in `src/lib/konten.js`: `tampil: false` hides a client or
  project; text is replaced only when it is a non-empty string (a blank language keeps the old text);
  `situs.json` values are used only when well formed (email, digits-only WhatsApp, https links);
  unknown slugs, bad shapes and a missing file fall back to the old content, so a typo in the CMS cannot
  break a page. Build-time data: an edit is a commit, so it shows after the deploy. The Immersive
  version reads the same merge through `imersif/bersama.js`. The CMS fields are one object in
  `src/lib/admin/config.js`, served as `/admin/config.yml` (JSON is valid YAML), and a test keeps its
  field names equal to the keys in the JSON files, so a new key needs a new field there.
  `/admin` skips Paraglide (`adaJalurAdmin` in `hooks.server.js`) and answers 503 until
  `ADMIN_API_ASAL` (the login proxy's address, https) is set on the Vercel project. Sveltia loads from
  unpkg with a pinned version and an SRI hash (`src/lib/admin/halaman.js`).
- **Icons** are SVG path data in `src/lib/ikon.js`, one export per icon, generated from react-icons by
  `scripts/ikon.mjs` together with `src/lib/teknologi.js` (the architecture tech catalog). After adding a
  technology to `components/arsitektur/teknologi.js`, run `node web/scripts/ikon.mjs` from a checkout
  that has the old site's `node_modules`; `teknologi.test.js` fails until you do.
- **Components** live in `src/lib/komponen/`, one per old React component, with the behaviour that
  needs a browser in plain modules beside them (`ringan-hidup.js`, `jelajah.js`, `kontak.js`).
  `Kontak.svelte` (the brief form) is ported but not mounted yet: the old site shows it only in the
  Immersive version, which is slice 4. It sends through EmailJS's REST endpoint and reports the result
  in place instead of a sweetalert2 dialog.
- **Tests** render components with `svelte/server` per locale (`render.test.js`) and call the route
  `load` functions directly (`src/routes/load.test.js`); no DOM library is installed.
- **Motion:** Lenis starts once in `src/routes/+layout.svelte`; GSAP code runs inside `gsap.context()`
  in `$effect` and reverts on cleanup.
- **Shared 3D modules** in `../components/stasiun/` and the plain modules of `pembuka/` and `musik/` are
  imported by path; `tests/modul-bersama.test.mjs` at the repo root keeps them free of React and Next.

- **Immersive (slice 4)** lives in `src/lib/imersif/`; the home renders both layouts and
  `html[data-mode]` picks one (`src/lib/mode.svelte.js`, pre-paint script in the layout, same rules as
  `components/mode/pilihMode.js`). Every shared module it uses goes through
  `src/lib/imersif/bersama.js` (one place to change at cut-over); `adegan.js` and three.js load with
  `import()` after the page renders. The Svelte files are ports of `DuniaV5`, `CeritaV5` + `KartuBabak` +
  `ZoomGlobe`, `ModulLab`, `Gerbang` + `HeadlineGulir`, `Klien`, `PemutarMusik` and `Pembuka`, plus the
  bar's `ModeSwitch`, `TombolJeda`, `TombolSuara` and `TombolBantuan`; a behaviour change in one goes into
  the other too. `three` is pinned to the old site's version and deduped (`resolve.dedupe`) so the shared
  modules resolve it from `web/node_modules`, the only folder the Vercel build installs.

On Windows without Developer Mode, `npm run build` finishes the Vite build and then stops at the
adapter with `EPERM ... symlink`: adapter-vercel links function folders. Use `npx vite preview` for a
local check; the Vercel build on Linux is the full build.

- **Old URLs (slice 5, ADR 0065):** `src/lib/zona.js` and the `zonaLama` handle send lab zones and `/bank` to their
  Vercel projects, redirect `/v5` and the retired locales, and skip Paraglide for `/api`, `/admin`, `/bank` and
  `/lab/<zona>`. `/api/bank/*` is `src/lib/server/bank.js` (forwards to the Rust API through
  `../lib/bank/api.js`; env `BANK_API_ASAL`, `BANK_API_KUNCI`, `IP_DARI_CLOUDFLARE`). A new route in the old `app/`
  fails `src/lib/url-lama.test.js` until it is mapped there.

- **Gate (slice 6):** `.github/workflows/web.yml` runs tests, build and `scripts/gerbang/gerbang.mjs` (bytes, JS,
  requests, CLS, console errors and world-ready against `scripts/gerbang/anggaran.json`, taken from the baseline
  table). Locally: `npx vite build`, `npx vite preview --port 4173`, then
  `node scripts/gerbang/gerbang.mjs http://localhost:4173` (set `CHROME_PATH` if Chrome is elsewhere). Lighthouse
  scores are not gated in CI (shared runner CPU); measure them on the PC with the baseline's `ab.mjs`.

- **Archive (slice 8, ADR 0056):** `src/routes/arsip/cd/` and `src/lib/arsip/` (ports of the rack-world React
  components; the plain modules stay in `../components/dunia` and `../components/imersif`). A change to those
  modules affects both sites until cut-over. `vite.config.js` aliases `@` to the repo root for them.

- **Izubot (slice 9):** `src/lib/izubot/` (ports of `Izubot.jsx` and `Obrolan.jsx`; the plain modules stay in
  `../components/izubot`) and `src/lib/server/izubot.js` for `/api/izubot/*` (env `BANK_API_ASAL`, `BANK_API_KUNCI`,
  `IP_DARI_CLOUDFLARE`, `TURNSTILE_SITE_KEY`). A change to `components/izubot/*.js` affects both sites until cut-over.

- **Hosting on ayam-pod (slice 7, ADR 0066):** `ADAPTER=node npm run build` uses adapter-node (output `build/`, plain
  JS, no `node_modules` needed at runtime); without `ADAPTER` the build is still adapter-vercel. `INDEKS=1` in the
  server env removes the noindex header and meta (`src/hooks.server.js`); without it every page stays noindex. Deploy,
  the rehearsal hostname and the one-command rollback are in `deploy/web/README.md`.
