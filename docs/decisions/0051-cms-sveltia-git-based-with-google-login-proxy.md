# 0051. CMS: Sveltia (git-based), Google login through a Rust proxy

- Date: 2026-12-03
- Status: Accepted

## Context
Payload (ADR 0026) is a Next.js app, which the rewrite (ADR 0047) leaves. The CMS edits per-locale UI text,
localized project entries, clients and site settings for one editor. Bank guest codes are runtime data and move
to the Rust API. Research on 3 Dec 2026 (board D2): Sveltia CMS 5 is out of beta with field-level i18n; Directus
and Strapi need an always-on Node server. Second round: Sveltia has no Google login; its GitHub backend accepts a
Decap-style external authenticator, then calls `GET /user`, which a GitHub App installation token cannot call,
so handing it a short-lived app token breaks sign-in.

## Options considered
CMS: Sveltia (8/10), own Rust admin (5/10), Payload headless (6/10), Directus or Strapi (4/10).
Login: GitHub via sveltia-cms-auth (8/10), a Rust proxy with Google login (6/10), Sveltia CMS Additions with
username and password (7/10, Google planned upstream).

## Decision (decided by: Farrez)
Sveltia CMS, with Google login kept ("opsi 1, google login still") through a Rust proxy on the Axum backend
(ADR 0052).

## Reasoning
Farrez's words: "opsi 1, google login still". Drafted by the agent from his choices, not corrected: "Content
stays as files in the repo, and I still sign in with Google like the current admin."

## Consequences
- Content and messages become JSON in the repo; an edit is a commit plus a rebuild.
- The proxy: Google OIDC with an email allowlist, a session cookie, and a GitHub App installation token kept on
  the server; Sveltia talks to the proxy as its GitHub API root and gets a synthetic `/user`.
- Unverified: whether Sveltia's GitHub backend honours `api_root`. A spike settles it first; if it fails, fall
  back to GitHub login (sveltia-cms-auth) and record that here.
- Commits name the editor as author (set by the proxy), not the app bot.
- The Google OAuth client sits in a project in Testing with only Farrez as test user, plus the allowlist.
- Payload, its tables and the KodeBank collection retire after cut-over (ADR 0055).
