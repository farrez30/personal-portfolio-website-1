# 0047. Rewrite the portfolio to a Rust backend and a SvelteKit front end

- Date: 2026-12-03
- Status: Accepted

## Context
Farrez asked whether rewriting to Rust (alone or beside Laravel) with a light front end such as Svelte keeps quality
while improving load. Research on 3 Dec 2026 (board section E): field Core Web Vitals show the same 84% mobile LCP
pass rate for Svelte and React sites; this site's weight is the 3D world (three.js, GLB, textures, shader compile),
which a framework swap does not shrink; chat latency is dominated by LLM tokens; Payload, next-intl and the admin
would have to be replaced.

## Options considered
1. No rewrite, measure and optimise the 3D path (9/10, the agent's recommendation).
2. The same plus one small Rust service as a learning project (7/10).
3. Full rewrite to Rust and SvelteKit (2/10).
4. Rust beside Laravel (2/10).
Then, for option 3: staged migration while Next.js keeps serving, full rewrite now with the chat agent waiting,
or a separate learning slice first.

## Decision (decided by: Farrez)
Option 3, full rewrite now; the chat agent waits for the new stack. The agent's assessment (2/10 for the stated
goal of load speed) is recorded here and was not changed by new data.

## Reasoning
Drafted by the agent from Farrez's choices, not corrected: "I want the portfolio itself built on Rust and SvelteKit
now, and the agent built once on that stack rather than twice."

## Consequences
- Open decisions before code: CMS to replace Payload, Rust framework and hosting (workers-rs on the Worker from
  ADR 0045, or Axum on a VPS), i18n library, how the 3D world modules move over, and how the sessions still working
  on `components/stasiun/` hand over.
- Measure the current site first (bundle, mobile waterfall) so the rewrite has a baseline to beat.
- Revisit if the new stack misses the baseline, or the 3D work cannot pause long enough to move.
