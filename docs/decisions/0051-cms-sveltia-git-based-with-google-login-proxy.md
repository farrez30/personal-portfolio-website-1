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
- Spike, 4 Dec 2026 (`crates/spike-sveltia`, Sveltia CMS 5.3.0): **`api_root` is honoured.** A local Rust proxy
  served the Decap-style popup (`base_url` + `auth_endpoint`), handed Sveltia an opaque session token, answered
  `GET /api/v3/user` with a synthetic profile and forwarded every other REST and GraphQL call to api.github.com
  with a token held only by the proxy. Sveltia signed in, listed the collection and saved an entry: commit
  `692e696` on a throwaway branch (deleted afterwards), 12 calls all through the proxy. Details for slice 3:
  - Sveltia treats any `api_root` other than `https://api.github.com` as GitHub Enterprise and calls
    `<api_root>/api/v3/...` and `<api_root>/api/graphql`, so the proxy serves those two prefixes.
  - It saves with GraphQL `createCommitOnBranch`, which takes no author: the commit author is the token's owner.
    With a GitHub App installation token that is the app bot, so naming the editor needs the proxy to add a
    `Co-authored-by` line to the mutation's message, or to rewrite the save into git data REST calls.
  - Not yet proven with a real installation token (no GitHub App exists yet; the spike used the owner's own
    token as the stand-in). Sveltia needs `permissions.push` from `GET /repos/{owner}/{repo}`; if an installation
    token omits it, the proxy fills it in. This is the first check in slice 3.
- Commits name the editor as author (set by the proxy), not the app bot.
- The Google OAuth client sits in a project in Testing with only Farrez as test user, plus the allowlist.
- Payload, its tables and the KodeBank collection retire after cut-over (ADR 0055).

## Update, 8 Dec 2026: proxy built
`crates/api/src/admin/` implements the proxy (guide: `docs/admin-proxy.md`). Choices made while building it:
- The session token is a signed, expiring bearer token (12 h) handed to Sveltia through the Decap popup protocol; a
  cookie is used only for the OAuth round trip (state, nonce, PKCE), because Sveltia sends its token in a header
  and a cross-origin cookie would not reach `/api`.
- The id_token comes straight from Google's token endpoint over TLS, so its signature is not re-checked (OpenID
  Connect Core 3.1.3.7, step 6); issuer, audience, expiry, nonce, verified email and the allowlist are.
- Beyond the plan: writes are limited to the content folders, REST is read-only (Sveltia 5.3.0 saves through
  GraphQL), and the GraphQL body is parsed and checked, not forwarded blindly.
- Open: popup `window.opener` across the Google hop, and a stable API hostname for the redirect URI.
