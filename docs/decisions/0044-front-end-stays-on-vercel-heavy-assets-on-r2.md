# 0044. Front end stays on Vercel, heavy assets move to Cloudflare R2

- Date: 2026-12-03
- Status: Accepted

## Context
Farrez asked whether the portfolio should leave Vercel for his VPS, fully or partly. Research on 3 Dec 2026
(board `_referensi/portofolio-arah/asisten-infra/`, section A): load is driven by the 3D world, not by where the
page runs. Vercel Hobby is "personal or non-commercial" with "commercial" undefined, caps transfer at 100 GB and
pauses a capped feature for up to 30 days. R2 has free egress.

## Options considered
1. Stay on Vercel, move GLB, KTX2 and audio to R2 (8/10).
2. Cloudflare Workers with OpenNext (6/10): $5/month, but next-intl's proxy.ts is experimental there.
3. Full self-host on a VPS behind Cloudflare (4/10): cheapest, but the VPS becomes a single point of failure.
4. Netlify (2/10): credit model is too small for 3D assets.

## Decision (decided by: Farrez)
Option 1. With the rewrite in ADR 0047 the front end becomes SvelteKit, which deploys to Vercel with its adapter,
so this decision holds for the new stack.

## Reasoning
Drafted by the agent from Farrez's choice on the board, not corrected: "Keep the page on managed edge hosting
and move only the heavy bytes, so nothing goes down while the bandwidth cost moves to free egress."

## Consequences
- Asset URLs move to an R2 custom domain; CORS and cache headers set there.
- If the portfolio is used to win paid work, treat it as commercial and move to Pro ($20).
- Revisit if traffic passes the Hobby caps or Vercel changes the terms.
