# 0066. Cut-over by self-hosting SvelteKit on ayam-pod, Next kept as the rollback

- Date: 2026-12-08
- Status: Accepted. Cut over on 8 Dec 2026 (farrez.dev and www now served by SvelteKit on ayam-pod; Next on :3210 is the rollback). Replaces the "move the `farrez.vercel.app` alias" part of ADR 0055; its parity gate stays.

## Context
ADR 0055 planned the switch as moving a Vercel alias between two projects. Since then ADR 0063 moved farrez.dev to
ayam-pod behind the named Cloudflare tunnel `portofolio`, and ADR 0060 and 0065 put the Rust API and the old-URL rules
on the same machine. The Next site listens on 127.0.0.1:3210; Vercel only hosts the old preview and the zone projects.

## Options considered
1. **Self-host `web/` on ayam-pod (adapter-node, port 3211), switch by changing the tunnel's port, Next stays up.**
2. Alias on Vercel as ADR 0055 said. Hobby allows 100 CLI deployments a day, which was already hit, and farrez.dev no
   longer points at Vercel, so an alias move would not change what visitors see.
3. Cloudflare Workers or Pages for `web/`. Needs a different adapter and moves the API hop to the edge; not tried.

## Decision (decided by: Farrez)
Option 1. The cut-over changes one port in `~/.cloudflared/config.yml`; rollback changes it back.

## Reasoning
Drafted by the agent from Farrez's words, not corrected: "it matches how the site is hosted now (farrez.dev is served
from ayam-pod through a Cloudflare named tunnel, ADR 0063) and the chat API in Rust that is already there, and the old
Next site stays alive as the rollback."

## Who serves what after the cut-over
- farrez.dev, www: SvelteKit `:3211` (`INDEKS=1`, otherwise it stays noindex). api.farrez.dev: Rust `:8787`, unchanged.
- `/api/izubot/*` and `/api/bank/*`: SvelteKit routes that forward to the Rust API with the visitor IP (`cf-connecting-ip`).
- `/lab/<zona>`, `/bank`, `/v5`, de/ja/nl: SvelteKit hooks (ADR 0065). `/admin`: Sveltia, 503 until `ADMIN_API_ASAL` exists.
- Payload `/admin`, `/api/users/*`, `/api/google/*`: only Next. They stop answering on farrez.dev at the cut-over.
- Next on `:3210` keeps running unrouted, reachable for rollback and for a Payload edit through a tunnel hostname.

## Consequences
- SvelteKit runs as `portofolio-svelte.service` (`deploy/web/`, own env, own releases); build is `vite build` on the PC,
  output is plain JS, so the server needs no `npm install`.
- A rehearsal hostname, `uji.farrez.dev` on its own tunnel, runs the same switch script as production
  (`pasang.sh alih`); moving production needs `IZIN_PROD=ya`, so a rehearsal cannot move it by mistake.
- New dependency: `@sveltejs/adapter-node` 6.0.6 (official, `npm audit` clean, released 25 Nov 2026).
- Not at parity yet (details and measurements in `docs/tulis-ulang.md`, slice 7 status): the CMS login proxy for `/admin`
  is not live, owner bank login is missing, Payload's hidden-client flags were never read, and the LCP part of ADR 0055's
  gate fails against the Vercel baseline for hosting reasons (it must be restated as the new site against Next on the
  same host). Farrez gave the go on 8 Dec 2026 knowing these gaps.
- Revisit if SvelteKit's memory or CPU on the 2-core VPS hurts Hermes, or if Cloudflare flags the large files (ADR 0063).
