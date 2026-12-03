# 0058. API data in its own Neon project in Singapore, a quick tunnel until there is a domain, the site forwards bank routes

- Date: 2026-12-04
- Status: Accepted

## Context
Slice 2 of the rewrite (`docs/tulis-ulang.md`) puts the Rust API on ayam-pod (ADR 0052). Three facts found on
4 Dec 2026 changed the plan in ADR 0046, 0052 and 0053:
- The Payload database (Neon `farrez-portfolio`, org VCC) is in `aws-us-east-1`, not Singapore as ADR 0053 assumed:
  about 230 ms per query from Jakarta against about 20 ms for Singapore.
- Farrez's personal Cloudflare account has no zone, so a named tunnel hostname has nowhere to live. The only zone
  reachable is `coderoach.id`, in the Coderoach account that Wafi also administers.
- Behind a Vercel rewrite every guest reaches the API from a Vercel IP, so a per-IP lockout would let one guesser
  lock everyone out.

## Options considered
Database: a new Neon project in Singapore with its own role (recommended); a schema in the existing us-east-1
database (ADR 0046 as written, 0.5-0.7 s per bank login); Postgres on ayam-pod itself.
Hostname: a subdomain of coderoach.id; buy a personal domain; a quick tunnel (`trycloudflare.com`) for now.
Site: keep the old Payload bank routes; forward them to the API now.

## Decision (decided by: Farrez)
- Database: "opsi 1 plus mirror atau pindah ke vps ayam-pod saya saja juga(?)". Built: Neon project `portofolio-api`
  (`rapid-cell-25300410`, aws-ap-southeast-1, Postgres 17), schemas `bank` and `pengunjung`, a login role
  `portofolio_api` created in SQL (not a Neon console role, so not in `neon_superuser`) with table grants only. The
  mirror is the server env and a nightly dump in ayam-pod's encrypted Drive backup (ADR 0013 ayam-pod).
- Hostname: "Quick tunnel dulu".
- Site: "Sambung sekarang". `/api/bank/masuk` and `/api/bank/sesi` forward to the API when `BANK_API_ASAL` is set,
  with a shared secret (`BANK_API_KUNCI` on Vercel, `PROXY_KUNCI` on the server) so the API trusts `x-klien-ip`.

## Reasoning
Farrez's words, quoted above. The question mark on the VPS option is answered here: Postgres on ayam-pod would cut
query time to near zero but adds patching, backups and RAM on a 2-core VPS that already runs Hermes and LiteLLM, and
it fails together with the API anyway. The agent rates Neon Singapore plus the backup 8/10 and Postgres on the VPS
6/10. The code only reads `DATABASE_URL`, so moving later is a dump, a restore and one env line.

## Consequences
- A quick tunnel has no WAF rule, no fixed address and no uptime promise: the address changes whenever
  `portofolio-tunnel.service` restarts, and then `BANK_API_ASAL` on Vercel must be updated and redeployed. The API's
  own rate limit and database lockout are the only bot defence until a named tunnel exists.
- Guest codes from Payload cannot move: their fingerprints are keyed by `PAYLOAD_SECRET`, a sensitive Vercel variable.
  Each guest gets a new code (`npm run bank:kode -- -Nama <name>`). Unsetting `BANK_API_ASAL` returns to the old routes.
- The owner is still recognised by the Payload session until slice 3 replaces the CMS.
- Revisit when a personal domain exists (named tunnel plus WAF rate rule), or if Neon Free limits bite.
