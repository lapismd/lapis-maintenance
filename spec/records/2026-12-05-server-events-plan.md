# Server-only Maintenance and event-driven sync

The user replaced the earlier dual-host requirement: retire the standalone token
application, preserve the hosted OAuth PWA and fixture-only Storybook. Pages
becomes a migration page that retires the old service worker and preserves the
workspace fragment when opening the hosted application. Reference adapters remain
for tests; production does not select them.

Signed GitHub deliveries enqueue repository invalidations in SQLite. The handler
verifies the exact raw body, rejects malformed/oversized/unsigned payloads, dedupes
delivery IDs and acknowledges before any provider work. Only active monitored
repositories are scheduled. Coalesced generations prevent events arriving during
collection from being lost. The read-only poller wakes every two seconds and
reconciles every five minutes as recovery for missing webhooks. Independent
repository backoff and a durable shared provider cooldown retain previous facts.
Ten-minute mirror freshness remains explicit.

Account collectors reuse newer provider-independent mirror REST facts and only
the exact read-only MaintenanceInventory GraphQL query. Repository permissions,
environment eligibility, identity and commands remain account-specific. Derived
account caches expire when newer mirror evidence arrives. No full review-resource
prefetch for unopened items remains: persisted subscriptions are collected, with
new subscriptions serviced promptly and rate limits respected across cycles.
HTTP display reads remain SQLite-only and never contact GitHub.

Qualification requires signature/dedupe/restart/racing-event/backoff tests,
account cache and request-count evidence, zero-provider display acceptance,
full functional/accessibility/PWA/image/hosted CI, and production webhook delivery
and refresh evidence before declaring activation.
