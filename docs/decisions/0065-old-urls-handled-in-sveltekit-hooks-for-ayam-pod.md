# 0065. Old URLs stay alive through SvelteKit hooks, because the new site will run on ayam-pod

- Date: 2026-12-07
- Status: Accepted

## Context
Slice 5 of the rewrite (`docs/tulis-ulang.md`) was written as "zone rewrites and redirects in `vercel.json`".
Since then ADR 0063 moved farrez.dev to ayam-pod behind a Cloudflare tunnel, and the cut-over gate of ADR 0055
still says every old URL must answer 200 or a redirect. The old site proxies the System Design Lab zones
(`/lab/<zona>/...`) and the private `bank-gerak` catalogue (`/bank`) to other Vercel projects, forwards
`/api/bank/*` to the Rust API, and redirects `/v5` and `de|ja|nl` paths.

## Options considered
1. Rules in SvelteKit hooks, built from `content/lab.js` and `content/bank.js` (recommended).
2. Rules in `web/vercel.json`. Only works on Vercel, and it is not proven that `vercel.json` rewrites apply to a
   Build Output API deployment like `farrez-web`; proving it costs deployments from a daily budget already hit.
3. Wait until the host is chosen.

## Decision (decided by: Farrez)
Asked which option to use, Farrez answered "pakai ayam-pod": the new site runs on ayam-pod, so rules cannot depend on
Vercel. Option 1.

## Reasoning
In Farrez's words, "pakai ayam-pod". Drafted by the agent from that answer, not corrected: the rules live in code so
they work on any host, and they are testable with Vitest.

## Consequences
- `web/src/lib/zona.js` decides redirect, forward or pass; `hooks.server.js` runs it before Paraglide, because
  zones and APIs carry no locale. Rules come from the same files as the old `next.config.mjs`, so a new zone is
  added in one place.
- Every zone request now costs a Node request on ayam-pod (a proxy hop to Vercel). If that load hurts, move the
  rewrites to a Cloudflare rule or Worker.
- `web/` still builds with adapter-vercel. Running on ayam-pod needs adapter-node (and `ORIGIN` behind the tunnel):
  a separate change in slice 7.
- `/api/bank/sesi` knows guests only. The owner was recognised by the Payload session, which retires; the owner
  login belongs to the Google proxy of slice 3.
- `/arsip/cd`, `/api/izubot/*`, `/api/google/*` and Payload's REST are gaps, listed with reasons in
  `web/src/lib/url-lama.test.js`; that test fails when the old `app/` gains a URL nobody mapped.
- Revisit if the site returns to Vercel (then `vercel.json` is cheaper) or if zone traffic loads the VPS.
