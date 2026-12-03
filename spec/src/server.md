# Hosted data and command service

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

Workflow discovery validates a positive numeric workflow identity and an explicit
branch/tag ref with a commit before provider reads, preventing request data from
becoming an arbitrary provider path.

### Acceptance details

- Reuse the existing command policies and provider adapters, immutable PR/head/run-attempt/environment/definition identities and one fresh action preflight; GitHub remains authoritative for repository rules.
- Authenticate and validate every request, enforce the monitored repository boundary and existing consumer holds, and reject arbitrary provider endpoints and mutations.
- Persist request/payload identity before execution; completed results deduplicate and interrupted or uncertain targets never replay, including after process restarts; preserve accepted, rejected, completed and uncertain outcomes.
- Read-only background sync and post-merge CI collection perform no GitHub writes, inference, automatic repairs, merges, approvals or releases.
