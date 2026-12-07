# 0063. Self-host the site on ayam-pod behind Cloudflare

- Date: 2026-12-04
- Status: Accepted. Cut over on 7 Dec 2026: farrez.dev and www.farrez.dev serve from ayam-pod through the named tunnel `portofolio`

## Context
On 4 Dec 2026 the redeploy of PR #206 hit Vercel Hobby's limit of 100 deployments a day
(`api-deployments-free-per-day`). Farrez asked why the site should not move to his own VPS, and said he wants a CDN.
A personal domain is being bought in another session. ayam-pod (Sumopod, Jakarta, 2 vCPU, 7.4 GB RAM, 5.6 GB free,
58 GB disk free, load about 0.05) already runs Hermes, LiteLLM, Agent OS and the Rust API (ADR 0060).

## Options considered
1. **Everything on ayam-pod, with Cloudflare proxying the new domain (chosen).**
2. Front end on Cloudflare Workers or Pages after the SvelteKit rewrite, API on ayam-pod (the agent's recommendation).
3. Cloudflare only. Rejected: the Rust API and its rate limits still need a server.

## Decision (decided by: Farrez)
Option 1. The Next.js site runs on ayam-pod as `output: "standalone"`, reached only through a named Cloudflare Tunnel
on the new domain, with the API on `api.<domain>` in the same tunnel. Vercel stays live until the cut-over, and a
rollback means pointing DNS back at it.

## Reasoning
In Farrez's words: "kenapa kita tidak pindahkan saja ke vps pribadi saya?" and "pengen cdn juga". The agent rated this
5/10 against 8/10 for option 2. Under option 1 HTML is rendered in Jakarta for every visitor, and the site goes down
with the VPS. Option 1 is faster to ship, and it does not wait for the rewrite.

## Facts checked (Cloudflare and Next.js docs, read 4 Dec 2026)
- Free plan caches by extension. HTML, JSON, `.glb`, `.gltf` and `.wav` are not cached by default. It allows 10 Cache
  Rules and 5 WAF custom rules. The largest cacheable file is 512 MB, and request bodies are capped at 100 MB.
- A tunnel hostname inherits the zone's cache and WAF rules. Tunnel is listed for all plans, but no bandwidth figure
  is published.
- Dynamic Next pages send `private, no-store`. Hashed assets send `immutable`. Cloudflare warns against `s-maxage`
  together with `stale-while-revalidate`, which is the pair ISR sends.
- The self-serve terms let Cloudflare limit a site whose traffic is a "disproportionate" share of large files. The
  clause gives no number. `public/` holds 199 MB, including 76 MB of music, so treat this as a grey area.

## Consequences
- CDN gain: static assets, plus one Cache Rule for `.glb`, `.wav` and `/musik`. Correction after the first build
  (4 Dec): the locale and project pages are already prerendered (ISR) and send `s-maxage=3600,
  stale-while-revalidate=31532400`, so they are served from the Next cache in about 10 ms on the VPS. Caching that
  HTML at the edge needs a scoped Cache Rule with its own edge TTL, because of the warning above. Do not use "cache
  everything", because of `/admin`, `/api` and the bank routes.
- Prepared on 4 Dec 2026 (`deploy/situs/README.md`): `portofolio-web.service` on `127.0.0.1:3210`, Node v24.23.0,
  its own `PAYLOAD_SECRET`, and the bank forwarder pointed at the API on localhost.
- Build on the PC (Docker), not on the VPS. A Next build would starve Hermes on 2 cores. Ship `.next/standalone`
  plus `public` and `.next/static`, and delete any copied `.env`.
- `PAYLOAD_SECRET` is a sensitive Vercel variable and cannot be read back. Either take it from Bitwarden or rotate it.
  Rotating it is assumed to log out admin sessions only; this is unverified.
- The Payload database is in Neon `aws-us-east-1`. A cache miss from Jakarta costs about 230 ms per query, where on
  Vercel it was next to the database. `unstable_cache` (1 hour) hides most of it. Moving the database to Singapore
  is a follow-up.
- Zone rewrites to the Lab and bank-gerak Vercel projects keep working as plain proxies. This was read from
  `next.config.mjs` and has not been run.
- Revisit when the SvelteKit rewrite ships (option 2 becomes cheap), if the VPS gets overloaded, or if Cloudflare
  flags the large files.

## Cut-over, 7 Dec 2026
- Build on the VPS (`BANGUN_DI=server`) worked once the Neon pool was capped (`DB_POOL_MAX=3`) and the build ran at Nice 19; parallel prerender had timed out against Neon before. The PC build stays the default.
- DNS: apex and www are proxied CNAMEs to the tunnel (made with `cloudflared tunnel route dns`; dashboard API writes return 403 for scripted fetches). Rollback: apex A 64.29.17.1 (DNS only) and www CNAME acc2ccd064be6466.vercel-dns-017.com.
- Visitor IP comes from `cf-connecting-ip` only (`IP_DARI_CLOUDFLARE=1`); `x-real-ip` and `x-forwarded-for` can be forged behind the tunnel.
- While editing the zone the Hostinger MX `mx1` (priority 5) disappeared and was re-added by hand. Cause unknown: check the MX records after any DNS edit.
- Cloudflare rules, applied the same day through an API token (`Cache Rules`, `Single Redirect`, `Zone WAF`: Edit, this zone only, expires 14 Dec 2026). The rule bodies are in `deploy/situs/cloudflare/`; apply one with `PUT /zones/{zone}/rulesets/phases/{phase}/entrypoint`. Proof by curl: www to apex is 301 with path and query kept; `.glb` goes MISS then REVALIDATED and `/_next/static` is HIT while HTML and `/admin` stay DYNAMIC; `/.env`, `/wp-login.php`, `/xmlrpc.php`, `/.git/config` return 403; POST `/api/users/*` is rate limited to 5 per 10 s (free plan allows one rule, period 10 s).
- Google admin login needed a code fix: behind the tunnel `req.url` is `localhost:3210`, so `redirect_uri` pointed at localhost. `asalPublik()` now uses `NEXT_PUBLIC_SITE_URL` in production (PR 228). The Host header is not trusted.
- Minor finding, not changed: `/api/access` answers anonymous requests (Payload default) and shows the permission shape.
