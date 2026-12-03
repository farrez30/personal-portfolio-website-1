# 0045. Chat agent backend: Cloudflare Worker, Tunnel to the LiteLLM gateway on ayam-pod

- Date: 2026-12-03
- Status: Accepted. The Worker part is superseded by ADR 0052 (Axum on ayam-pod).

## Context
The portfolio gets a public chat agent with a mascot (ADR 0049). LLM calls must go through Farrez's own LiteLLM
gateway on ayam-pod, which is tailnet-only (ayam-pod ADR 0007). Budget is $5 a month. OWASP LLM Top 10 2026 lists
unbounded consumption as LLM06; adaptive attacks get through every published prompt-injection filter
(Nasr et al., arXiv 2510.09023).

## Options considered
1. Cloudflare Worker with Durable Objects (rate limit, sessions, daily cap), reaching LiteLLM through a Cloudflare
   Tunnel with an Access service token and a scoped bot key (8/10).
2. A route on the front-end host calling a cheap provider directly (7/10): simplest, skips his own gateway.
3. A service on the VPS exposed through Tailscale Funnel or an open port (3/10).

## Decision (decided by: Farrez)
Option 1. Under ADR 0047 the Worker is the natural home for the Rust backend (workers-rs).

## Reasoning
Drafted by the agent from Farrez's choice on the board, not corrected: "Bots and cost limits stop at the edge, the
VPS opens no port, and the agent still runs on my own gateway and models."

## Consequences
- Assume prompt injection succeeds; make it worthless: public content only in context, actions are an allow-listed
  enum checked on server and client, no SQL or HTML from the model, no egress.
- Fallback to a direct cheap provider or a canned answer when ayam-pod is down.
- The master key never leaves ayam-pod; the bot key can call only its model routes.
