# 0052. Rust backend: Axum on ayam-pod behind Cloudflare Tunnel

- Date: 2026-12-03
- Status: Accepted. Supersedes the Worker part of ADR 0045.

## Context
The rewrite (ADR 0047) keeps pages in SvelteKit; Rust serves the dynamic API: the chat agent (ADR 0045, 0048),
bank guest codes, visitor events (ADR 0046) and the CMS login proxy (ADR 0051). Neon has no Jakarta region; the
nearest is Singapore. The LLM gateway runs on ayam-pod in Jakarta. Research on 3 Dec 2026 compared three runtimes
on 18 criteria (board D3). The first board scored workers-rs higher; the per-criterion round reversed that.

## Options considered
1. workers-rs on a Cloudflare Worker with Durable Objects and Hyperdrive (6.9/10): no server ops, but wasm
   without tokio, pre-1.0 crate (0.9.0), harder to debug and test.
2. Axum on ayam-pod, exposed only through Cloudflare Tunnel (8.3/10): same machine as the gateway, $0, plain
   cargo and tokio, easiest to test; patching and uptime are ours, and the VPS becomes a single point of failure.
3. A thin edge Worker in front of Axum (7.0/10): two layers and two pipelines.

## Decision (decided by: Farrez)
Option 2.

## Reasoning
Drafted by the agent from Farrez's choice after asking which option gives the most advantage, performance and
efficiency, not corrected: "Run the Rust API next to my own LLM gateway, where it is fastest to the model,
cheapest and easiest for me to learn and test."

## Consequences
- ADR 0045's Worker and Durable Objects are replaced: rate limit, the 3-5 call gate (tokio Semaphore), the daily
  cost cap and 7-day sessions live in Axum and Postgres. Bot defence uses Turnstile and a Cloudflare WAF rate
  rule on the API hostname. The other parts of 0045 stay.
- No inbound port opens; Tunnel needs `text/event-stream` to stream and has a 125 s read timeout, so the chat
  stream sends heartbeats every 20-30 s.
- When ayam-pod is down, chat, bank login, events and the CMS login are down; the site itself stays up. An
  uptime check and a fallback message in the front end are part of the slice.
- Abort the LLM call when the visitor disconnects, so cost stops with the stream.
- Revisit if ayam-pod uptime is poor, or if bank and events must survive VPS outages (move them to a Worker).
