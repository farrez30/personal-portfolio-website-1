# 0046. Visitor data in its own Neon schema, traffic in self-hosted Umami

- Date: 2026-12-03
- Status: Accepted

## Context
The agent asks visitors (optionally) who they are and which company, asks for feedback at the end, and Farrez
wants country, time on site, heatmaps and clicks. Heatmap tools cannot see inside a WebGL canvas. UU PDP 27/2022
requires recorded consent (Art. 22), deletion (Art. 43-44) and breach notice within 3x24 hours (Art. 46).

## Options considered
1. Same Neon database, own schema and least-privilege role, plus Umami v3.2 on the VPS (8/10).
2. A separate Neon project (6/10): isolated, but an idle Free project can be deleted after 90 days.
3. PostHog Cloud (6/10): records the canvas, about 76 KB of script and a consent banner.
4. Microsoft Clarity (4/10): Microsoft is the data controller, ad cookies, blind to the canvas.

## Decision (decided by: Farrez)
Option 1.

## Reasoning
Drafted by the agent from Farrez's choice on the board, not corrected: "One database to run, kept apart by schema,
and a light cookieless tracker on my own server."

## Consequences
- 3D interaction is logged as semantic events (section, object, dwell time) in our own table.
- Name and company are asked after a useful answer, never as a gate, with a one-line purpose and consent record.
- IP stored only as an HMAC with a rotating salt; chat logs deleted after the retention in ADR 0048.
