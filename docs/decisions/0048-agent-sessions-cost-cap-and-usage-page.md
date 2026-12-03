# 0048. Agent sessions, cost cap, concurrency and the usage page in Agent OS

- Date: 2026-12-03
- Status: Accepted

## Context
Budget $5 a month for the agent's LLM calls. Farrez wants to watch usage in Agent OS in detail: devices, sessions,
what happens on refresh or leaving, retention, compaction, concurrent use, bot defence. LiteLLM budgets, virtual
keys and spend logs need a database, and the ayam-pod gateway has none. Langfuse self-host needs about 19.5 GiB.

## Options considered
Cost guard: cap in the Worker plus a small Postgres for LiteLLM (8/10), Worker only (6/10), provider prepaid only (3/10).
Sessions: browser transcript with a 24-hour server session (recommended), or 7 days.
Usage view: own table and an Agent OS page (recommended), or that plus Langfuse Cloud Hobby.

## Decision (decided by: Farrez)
- Daily spend counter in a Durable Object, fail-closed; the LLM tiers stop at the cap and rule answers keep working.
  LiteLLM gets a small Postgres for spend logs and per-key limits (assumed from the bundled option; confirm).
- Sessions last 7 days: transcript in the visitor's browser, server keeps counters and the last 10 turns in a
  Durable Object deleted by an alarm after 7 days; at most 50 messages per chat. No LLM summary at first.
- 3-5 LLM calls in flight through one gate object; above that an instant "busy" reply plus the rule answer;
  LiteLLM max_parallel_requests per deployment as a second belt.
- Usage: LiteLLM CustomLogger and the Worker write one row per call and per event; a new Agent OS page shows
  unique devices (daily-salt hash), active sessions, tier mix, tokens and dollars per model, p50/p95 latency,
  errors, blocked bots, rate-limit hits and budget burn against $5.

## Reasoning
Drafted by the agent from Farrez's choices, not corrected: "Visitors can come back to a chat within a week, the
bill can never pass the cap, and I see every number on my own dashboard."

## Consequences
- Seven-day storage of chat text makes a short notice and consent more important for EU visitors.
- Revisit compaction if logs show chats longer than about 4k tokens.
