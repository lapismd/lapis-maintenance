# Database-backed automation admission

Initial implementation qualification on 2026-12-05. Later production acceptance
is recorded in [delivery evidence](2026-12-05-admission-settings-delivery.md).

The shared policy is persisted with monotonic revisions and an actor-attributed
audit. Settings reads use database observations. Fresh repository administration
and CSRF are required to save. A signed, exact coordinator main-workflow OIDC
identity owns the read-only policy lease and applied-readiness observation.
New writes fail closed on policy outage or revision change. Existing source,
registry, CI, provenance, ownership and no-replay gates remain independent.

Focused server/model tests: 8 passing. Settings Storybook: 6 failures before
(label mismatch and search identity), 8 passing after. Full Storybook: 261
passing; hosted acceptance: 4 passing; Pages/PWA migration: 3 passing.
Full validation and production application remain pending. No screenshots or
visual baselines changed. Source preparation migration remains separate.

Production PR43 and coordinator PR121 are merged. Server main 5387864c passed
all CI/image gates and deployment ieare19glx7dbblwauhdgq1o finished on immutable
image sha256:344363d2c40ae569c152d0de0a0296669bf03ca3528e6eb6ea0aaef8505d19eb.
Ready/fresh checks pass and the live Settings routes and setup-pending controls
were exercised in the real browser. The first coordinator run failed closed
because this repository uses GitHub immutable numeric OIDC subjects; the exact
provider configuration is now required, with legacy/foreign-owner negatives.
The exact API regression failed once before the repair and passes after it.
The later local test startup hit ENOSPC; clearing only disposable outputs
created by this run restored enough space for focused validation.

The subsequent trusted production run exposed GitHub's documented ten-minute
`nbf` backdating. The API fixture now matches that claim: its exact two-test
target failed once before the timestamp-bound repair and passes both tests
afterward. Excessively old/future `nbf`, future `iat`, expired tokens and an
issued lifetime above ten minutes still reject. Signature, exact immutable
workflow identity and audience checks remain unchanged. Provider reference:
https://docs.github.com/en/actions/concepts/security/openid-connect.
Full final-head CI and real coordinator application remain required.
