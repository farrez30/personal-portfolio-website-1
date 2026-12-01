# CLAUDE.md — personal-portfolio-website

Next.js portfolio dengan i18n (next-intl, 5 locale di `messages/`).

## Menjalankan di worktree

Baca `docs/pelajaran.md` dulu. Ringkasnya: `npx next dev --webpack -p <port>` (Turbopack gagal
membaca `node_modules` junction), buka lewat `http://localhost:<port>` (bukan `127.0.0.1`, karena
sumber dev diblokir dan dunia 3D tidak siap), dan hapus `AGENTS.md` buatan `next dev` sebelum commit.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
