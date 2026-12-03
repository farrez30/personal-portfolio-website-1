# web/

SvelteKit version of farrez.vercel.app (ADR 0047, plan in `docs/tulis-ulang.md`). Lives beside the
Next app until cut-over (ADR 0050, 0055) and deploys to its own Vercel project, `farrez-web`
(built with `--prefix web` from the repo root; settings in `docs/tulis-ulang.md`), noindex until it
matches the old site.

```powershell
npm install
npm run dev      # converts ../messages, then vite dev
npm test         # Vitest: message conversion, locale routing, old-locale redirects
npm run build    # see the Windows note below
```

- **Text** stays in `../messages/{en,id}.json`. `scripts/pesan.mjs` turns it into Paraglide's format in
  `web/messages/` (not committed) before every dev, test and build: `meta.title` becomes
  `m.meta_title()`, dashes in slugs become underscores, ICU plurals become inlang variants.
- **Locales:** `/en/...` and `/id/...`, always prefixed. `/` picks cookie, then Accept-Language, then
  `en`. `/de`, `/ja`, `/nl` and their subpaths answer 308 to `/en/...` (`src/lib/lokal-lama.js`).
- **Tokens and fonts** come from `../app/globals.css` by path; fonts are self-hosted through Fontsource.
- **Motion:** Lenis starts once in `src/routes/+layout.svelte`; GSAP code runs inside `gsap.context()`
  in `$effect` and reverts on cleanup.
- **Shared 3D modules** in `../components/stasiun/` and the plain modules of `pembuka/` and `musik/` are
  imported by path; `tests/modul-bersama.test.mjs` at the repo root keeps them free of React and Next.

- **Immersive (slice 4)** lives in `src/lib/imersif/` and, until the slice 1 shell and mode switch
  exist, on its own route `/en/imersif`. Every shared module it uses goes through
  `src/lib/imersif/bersama.js` (one place to change at cut-over); `adegan.js` and three.js load
  with `import()` after the page renders. The Svelte files are ports of `DuniaV5`, `CeritaV5` +
  `KartuBabak` + `ZoomGlobe`, `ModulLab`, `Gerbang` + `HeadlineGulir`, `PemutarMusik` and `Pembuka`;
  a behaviour change in one goes into the other too. `three` is pinned to the old site's version and
  deduped (`resolve.dedupe`) so the shared modules resolve it from `web/node_modules`, the only
  folder the Vercel build installs. Static files come from `../public` (`files.assets`).

On Windows without Developer Mode, `npm run build` finishes the Vite build and then stops at the
adapter with `EPERM ... symlink`: adapter-vercel links function folders. Use `npx vite preview` for a
local check; the Vercel build on Linux is the full build.
