# Hosted data and command service

The latest Deno-only scope restores Node/pnpm Community and Go Nostr Relay to
ordinary synchronized monitoring. Nostr Auth and the retained Deno hosts remain
excluded; historical observations remain preserved.

Mirror-driven account scans coalesce to one per minute, while new browser subscriptions may wake collection after five seconds; account permission observations expire sixty seconds after their original provider validation and are never shared with the mirror or extended by cache reuse. Explicit commands retain fresh preflight.

Only explicit browser display reads register optional account subscriptions; background publication cannot renew them, and schema migration leaves legacy prefetched observations retained but unsubscribed until requested. Failed retained mirror observations are eligible immediately while per-repository backoff remains authoritative.

Repository discovery and startup hydration exclude the reviewed Deno roots, including retained database scope rows. New collections omit them without deleting historical observations, ledgers or backups. The active native replacement repositories remain eligible for ordinary synchronized collection.

## LM-SERVER-004 — Shared automation admission policy

**Requirement.** The hosted service MUST persist revisioned organization defaults, repository overrides and actor-attributed policy changes in the retained database.

### Acceptance details

- Settings reads use stored policy and coordinator observations only; same-origin CSRF-protected saves require fresh repository administration, compare the expected revision atomically and retain an append-only before/after audit.
- Only the trusted coordinator main workflow with the exact immutable numeric owner/repository OIDC subject may read policy or report applied readiness through verified short-lived GitHub Actions OIDC; malformed, expired, wrong-audience, wrong-repository and wrong-workflow tokens fail closed.
  Accept GitHub's documented ten-minute `nbf` backdating relative to `iat`, while retaining a maximum ten-minute issued lifetime, thirty-second future clock tolerance and strict expiry; tokens outside these bounds fail closed.
- Policy responses bind a deterministic revision/digest; readiness acknowledgments bind that exact policy and authenticated run without changing settings or granting source preparation, publication, credentials or bypass authority.
- Defaults enable active non-Deno first-party maintenance; corrupt settings, unknown source readiness and stale coordinator application remain explicit, while restart and encrypted backup preserve policy and audit history.

## LM-SERVER-001 — Durable repository synchronization

**Requirement.** The server MUST retain AutoCraft's durable read-only GitHub synchronization while supplying Maintenance's current data contracts.

Encrypted backups may include an additional verified recovery recipient without
removing the existing recipient or invalidating historical archives; recovery keys
remain in operator custody outside source, images, browser state and CI.

Webhook requests verify HMAC SHA256 on bounded raw bodies and acknowledge only
persisted invalidations without provider IO. Delivery replay is deduplicated;
generations preserve events arriving during collection. Only monitored active
repositories can be scheduled. Durable cooldown and per-repository backoff survive
restarts; a five-minute reconciliation catches missed events within the existing
ten-minute freshness boundary. No payload establishes permission or causes writes.

Account collectors prefer newer shared provider-independent REST observations and
only the exact MaintenanceInventory GraphQL query; account metadata permissions
and pending-environment eligibility are never shared. New subscribed resources
wake the collector promptly without prefetching unopened reviews or bypassing a
provider reset time. New mirror observations invalidate derived account caches.

### Acceptance details

- Discover all accessible lapismd repositories with the dedicated read credential without granting write permission; preserve existing rows across schema upgrades and discover before retiring old scope.
- Use signed, deduplicated webhooks to enqueue coalesced durable repository refreshes; reconcile every five minutes with bounded concurrency, independent repository backoff and ten-minute freshness; retain thirty days of terminal PR summaries and last complete observations on partial or denied reads.
- Include open issues separately from PRs, paginated workflows, exact-head checks, default-branch CI and lazy activity/detail/report resources; bounded caches contain no credentials or logs.
- Per-user reads validate repository access before consuming shared provider-independent mirror facts; permissions and environment eligibility stay account-specific.

## LM-SERVER-002 — Explicit user commands

**Requirement.** The server MUST execute only explicit Maintenance commands as the signed-in GitHub user with fresh action-specific authority.

Rate limits and temporary GitHub authorization-check failures retain the encrypted
session while failing closed and observing provider retry timing. Only invalid
credentials or a changed identity end the session.

Workflow discovery validates a positive numeric workflow identity and an explicit
branch/tag ref with a commit before provider reads, preventing request data from
becoming an arbitrary provider path.

### Acceptance details

- Reuse the existing command policies and provider adapters, immutable PR/head/run-attempt/environment/definition identities and one fresh action preflight; GitHub remains authoritative for repository rules.
- Authenticate and validate every request, enforce the monitored repository boundary and existing consumer holds, and reject arbitrary provider endpoints and mutations.
- Persist request/payload identity before execution; completed results deduplicate and interrupted or uncertain targets never replay, including after process restarts; preserve accepted, rejected, completed and uncertain outcomes.
- Read-only background sync and post-merge CI collection perform no GitHub writes, inference, automatic repairs, merges, approvals or releases.

## LM-SERVER-003 — Synchronized display resources

**Requirement.** Hosted display requests MUST consume durable account-specific server observations without invoking GitHub.

Freshness monitoring includes both the dedicated mirror and active account
display snapshots so a healthy mirror cannot conceal a stalled display collector.
Normal host shutdown aborts unfinished work without invalidating already
completed observations or allowing late resource publication.
Shared provider/resource cache writes use an atomic replacement so concurrent
collectors cannot collide between deletion and insertion of the same key.

### Acceptance details

- Session bootstrap, forced refresh, details, reviews, activity, reports and dispatch discovery read stored resources only, while OAuth authentication, scheduled collectors and explicit command preflights retain their separate provider authority.
- A bounded scheduled collector runs independently of browser requests, revalidates active account identity and repository access, warms the inbox and only subscribed item resources and refreshes persisted cursor/filter/dispatch subscriptions on its collection cycle.
- First collection reports pending through bounded cancellable same-origin polling, while stale or failed observations retain their original time and explicit incomplete coverage with stale actions disabled.
- Missing, expired or denied authorization fails closed, access loss invalidates stored aggregates, changed targets retire old detail authority, restart resumes durable resources and explicit commands keep their fresh independent validation.
