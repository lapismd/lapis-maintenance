# Hosted data and command service

Repository discovery and startup hydration exclude the seven reviewed deprecated Deno roots, including retained database scope rows. New collections omit them without deleting historical observations, ledgers or backups. The active native replacement repositories remain eligible for ordinary synchronized collection.

## LM-SERVER-001 — Durable repository synchronization

**Requirement.** The server MUST retain AutoCraft's durable read-only GitHub synchronization while supplying Maintenance's current data contracts.

Encrypted backups may include an additional verified recovery recipient without
removing the existing recipient or invalidating historical archives; recovery keys
remain in operator custody outside source, images, browser state and CI.

### Acceptance details

- Discover all accessible lapismd repositories with the dedicated read credential without granting write permission; preserve existing rows across schema upgrades and discover before retiring old scope.
- Poll roughly every two minutes with bounded concurrency, independent repository backoff and ten-minute freshness; retain thirty days of terminal PR summaries and last complete observations on partial or denied reads.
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
- A bounded scheduled collector runs independently of browser requests, revalidates active account identity and repository access, proactively warms inbox/item resources and refreshes persisted cursor/filter/dispatch subscriptions on its collection cycle.
- First collection reports pending through bounded cancellable same-origin polling, while stale or failed observations retain their original time and explicit incomplete coverage with stale actions disabled.
- Missing, expired or denied authorization fails closed, access loss invalidates stored aggregates, changed targets retire old detail authority, restart resumes durable resources and explicit commands keep their fresh independent validation.
