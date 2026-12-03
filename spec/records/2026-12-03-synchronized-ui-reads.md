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

Cold immutable image and production deployment qualification remain pending;
the existing GitHub repository-consent approval is still required for real
signed-in account acceptance.
