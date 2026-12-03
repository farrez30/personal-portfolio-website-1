# 0053. Rust database access: sqlx on the Axum backend

- Date: 2026-12-03
- Status: Accepted

## Context
The Rust backend reads and writes Neon Postgres (Singapore): bank guest codes, visitor events (ADR 0046), agent
usage rows (ADR 0048), CMS sessions. Research on 3 Dec 2026 (board D4): in a Worker, Hyperdrive with
tokio-postgres was the documented path and sqlx only ran on an experimental target; natively on a VPS, sqlx 0.9
(18 Nov 2026) works fully, with compile-time checked queries and built-in migrations.

## Options considered
1. tokio-postgres through Hyperdrive, migrations with sqlx-cli (7/10, Worker only).
2. sqlx (8/10 natively on a VPS, 6/10 in a Worker).
3. SeaORM 2 or Diesel-async (4/10): more abstraction than a few tables need.

## Decision (decided by: Farrez)
Farrez first picked option 1 while the backend was planned as a Worker. When he chose Axum on ayam-pod
(ADR 0052), the question stated that this swaps D4 to sqlx natively, since Hyperdrive serves Workers only. So:
option 2, sqlx with a connection pool in Axum.

## Reasoning
Drafted by the agent from Farrez's choices, not corrected: "Use the database layer that fits the VPS backend and
checks my SQL at compile time."

## Consequences
- `sqlx::PgPool` in Axum; queries with `query!`/`query_as!`, checked against the schema (offline data committed
  for CI).
- Migrations are numbered SQL files under `crates/`, run by `sqlx migrate`; the visitor schema from ADR 0046 is
  created there. Payload's migrations stay with the old app until it retires.
- About 15-20 ms per query from Jakarta to Singapore; keep requests to one to three queries.
- Neon Free scales to zero after 5 idle minutes; the first request after that waits a few hundred ms.
- Revisit if the backend moves to a Worker (then Hyperdrive with tokio-postgres).
