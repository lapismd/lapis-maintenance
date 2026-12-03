# Hosted display read isolation

`server/synced-reads.test.ts` reproduced eight outbound GitHub requests from
session bootstrap and forced/cold display reads; the same regression now makes
zero requests while serving stored observations and respecting exclusions.

Display handlers now read bounded durable resources only. A separately owned
scheduled collector refreshes account authorization, the inbox and current item
resources without an open browser. Less common cursor/filter/dispatch resources
register subscriptions for a collection cycle; requests cannot start a live
fetch or accelerate the schedule. First collection uses cancellable pending
polling, and explicit commands retain their fresh independent preflight.

Focused tests cover stored results across restart, account isolation, stale
observations, expired/revoked access, changed targets, stale review/deployment
authority, bounded subscriptions, collector cadence and shutdown, same-origin
pending polling and command no-replay.

The repository-refresh projection regression had one failure before returning
only the requested repository and zero after; a full stored snapshot must not
duplicate unrelated rows through the existing scoped overlay controller.

The shutdown regression exposed one failure where aborting an in-flight cycle
invalidated a previously completed snapshot; normal shutdown now preserves its
freshness while aborting pending work, with zero failures on the same target.

Source qualification passes `pnpm check`, 308 unit tests, 13 retained native
sync/backup tests, 44 browser tests and 232 Storybook interaction/accessibility
tests. Both application builds, the server bundle, static Storybook and both
PWA suites pass, including a cold hosted server. `pnpm spec:check --base
main@origin` passes all four lanes and Spec Validator doctor passes all eleven
checks with QMD semantic search available. Canonical atomicity and chapter
mapping diagnostics exposed during the specification expansion were corrected
without changing the gates.

## Release and production evidence

- PR #31 merged exact checked head `ff2e07bd6b13d43d39e77ccafa9c88ae792b2d9f`; source run `47204965439` passed check and cold image acceptance.
- Main `e32aea1540b9f08e0c7e0d1a538ecdc6eb44450e` passed all check/image/Pages jobs in run `47206052996` and published `ghcr.io/lapismd/lapis-maintenance@sha256:f8d7a3de929a45b030dae0e3751d7b6435e441794bf792d9fe7930d7c35c55ca`.
- An isolated production mirror copy ran this image against live GitHub with the existing read-only credential and an in-memory qualification identity; all 31 repositories were available, and after stopping the collector four synchronized resources were served with zero provider calls while an uncollected resource returned 202, with database integrity preserved.
- Coolify deployment `serofpeueftvegnubtth5dzf` finished at 21:36 UTC on 2026-12-03, preserving the mirror volume and running only dashboard/poller/backup on this immutable image.
- Production readiness and freshness returned 200 with all 31 repositories and one active account snapshot fresh, and all 18 account display resources were collected; this is backend account evidence, while browser sign-in/installation acceptance remains separate.

Intermittent resource refresh failures in production were reproduced on a private
mirror/auth snapshot as `UNIQUE constraint failed` on a shared response key.
The provider reads succeeded; the old cache awaited deletion before insertion,
allowing two concurrent completions to collide. `server/cache.test.ts` concurrent
replacement had one failure before atomic upsert and zero after, retaining entry
and account limits. Cache-fix release evidence is recorded with its pull request.
