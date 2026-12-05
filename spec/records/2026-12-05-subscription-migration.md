# Explicit display subscription migration

Production acceptance of the webhook release exposed 304 retained optional
resources populated by the old eager collector. The first account cycle still
made 494 provider requests because their recent legacy timestamps looked like
browser subscriptions. The operational mitigation retired only optional
registrations last touched before the new service started, retaining their stored
values and original observation times; current browser reads can subscribe again.

The durable fix adds a separate requested timestamp, defaulting to zero for
legacy rows. Only HTTP display registration sets it; background publication and
failure cannot renew it. Pending and urgent collection require a recent explicit
request, so old prefetched observations survive migration without joining the
collection queue. Actual browser reads can activate the same retained identity.
Failed mirror observations also become eligible immediately, while persisted
repository and provider backoff continue to prevent retry storms.

The exact server resource/background/webhook targets pass 11 cases, including
migration from the prior schema with preserved cache contents, actual-request
activation, dormant expiry and failed-observation/backoff behavior. Full checks,
338 unit and 13 sync/backup tests and the specification gate pass locally.
The final head's hosted CI, cold image and production acceptance remain the
release authority; no resource body, credential, permission or command contract
is changed by this migration.

Continued request accounting also exposed full account scans on every new mirror
observation, sometimes five seconds apart. Mirror-driven account scans now
coalesce to at most one per minute; newly requested resources retain the short
admission path. Account-specific permission observations can be reused for sixty
seconds across collector instances, using their original validation timestamp so
reuse cannot extend authorization. Commands retain their independent fresh
preflight. Controlled regressions cover both boundaries with an injected clock.

The final source passes 339 unit and 13 sync/backup cases locally and the full
main release gate in Actions run `47459123580`. The qualified `2adab819` image is
deployed; its receipt is in `2026-12-05-server-events-qualification.md`.
Production schema inspection confirms the separate `requested` column. Retained
legacy activity, detail and review observations remain unsubscribed, while the
browser-requested snapshot and coordinator report are subscribed and fresh.
Between 01:21:57 and 01:22:35 UTC, persisted account request count increases by
four and mirror count by fourteen, without a blocked provider or repository
scheduling failure. This short live sample verifies collection after migration;
it is not a prediction of hourly usage during future repository activity.
