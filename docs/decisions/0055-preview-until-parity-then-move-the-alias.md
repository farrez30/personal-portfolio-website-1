# 0055. New site on a preview project until parity, then move the alias; baseline gate

- Date: 2026-12-03
- Status: Accepted

## Context
The rewrite (ADR 0047) has to run beside the live Next.js site until it matches it. Vercel's own guide
recommends page-by-page migration with microfrontends, but its examples are Next.js only, Hobby includes 50K
routed requests a month, and two apps on one domain would mean two music players and colliding asset paths.
ADR 0047 also asks the new stack to beat a measured baseline. Baseline taken on 3 Dec 2026 from production
b362aef (`_referensi/portofolio-arah/tulis-ulang/baseline/`, Lighthouse 12 mobile, median of 3, cold cache):
Light home score 45, LCP 3,950 ms, TBT 2,391 ms, CLS 0.297, 1,918 KB (344 KB JS); Immersive home score 39,
TBT 5,857 ms, 569 KB JS; project page score 83; world ready (`stasiun:siap`) 1.8 s desktop and 29.6 s on a
throttled phone with software WebGL.

## Options considered
1. Separate Vercel project on its own noindex `*.vercel.app` until parity, then move `farrez.vercel.app` to it;
   rollback by moving the alias back (8/10).
2. Path-by-path rewrites from the old site (6/10).
3. A new subdomain for good (4/10).

## Decision (decided by: Farrez)
Option 1.

## Reasoning
Drafted by the agent from Farrez's choice on the board, not corrected: "Build the whole new site where visitors
don't see it, switch once it is better, and keep a one-step way back."

## Consequences
- Gate before the switch: every median above is matched or beaten, measured with the same script on the same
  PC; plus every old URL answers 200 or a redirect.
- The old project stays deployed after the switch; it is the rollback and hosts nothing new.
- Moving a `vercel.app` alias between projects is from docs, not yet tried; rehearse it once before cut-over.
- The baseline also shows two stack-independent fixes (CLS from the folded music player, eager project
  illustrations); they are not blocked by the rewrite.
- Revisit if the migration runs past about two months; then switch to path-by-path.
