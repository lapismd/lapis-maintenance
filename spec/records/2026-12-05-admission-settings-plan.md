# Database-backed dependency admission settings

Status: server, UI and coordinator policy bridge are deployed and accepted in
production. Shared settings persistence, revision conflict handling and exact
OIDC authorization are implemented. Production save/reload/inheritance and
coordinator application reached revision 2. Source preparation has merged for
Notes, Tasks, Docs, Notebook, Plugins and native Terminal. Standalone Terminal
tooling and full source admission also merged with passing hosted checks. Community and Desktop retain concrete
source gates; this is not a claim that every repository can currently write.

See [delivery evidence](2026-12-05-admission-settings-delivery.md) for exact
revisions, runs and the remaining operational qualification.

## Diagnosis

The original diagnosis was that repository update entries were enabled, but source preparation was a second,
narrower constraint. At planning time, Notes main declared only
`@lapismd/design-core` in
`.github/dependency-automation/canonical-intake.json`. Tasks, Docs and Notebook
retained the original single-development-dependency profile. Desktop had a separate
validator-only profile. Plugins and Terminal also had incomplete package scope.
That explained packages reported outside automatic preparation;
refreshing the UI or enabling the repository entry cannot change those policies.

## Chosen navigation

Use both entry points to one settings model:

- **Automation settings** in the app navigation owns organization defaults and a
  searchable repository table. It exposes coverage, desired policy, effective
  policy, setup blockers and the last coordinator-applied revision in one place.
- **Repository → Settings → Dependency automation** owns that repository's
  overrides, with a clear Inherit organization defaults control. Operations
  preparation holds link directly to this tab and its affected package.

Use the existing Design Core AppShell, Tabs, Switch, RadioGroup and Command View
controls. Reuse the maintenance table for the repository overview. The existing
repository picker continues to control personal display selection; automation
settings are shared operator policy, not a browser preference.

The default is enabled for active non-Deno first-party consumers, covering every
published first-party package consumed by their active manifests. Repositories
with no applicable npm dependencies show Not applicable. Deprecated Deno code
stays excluded. Reconcile the earlier seven-repository exclusion list against
the user's newer Deno-only rule rather than continuing to label maintained
Community/Nostr projects as deprecated Deno code.

## Controls and feedback

- Enabled/inherit/disabled, with a reason when paused.
- All first-party packages by default; optional searchable package exclusions or
  an explicit selected-package scope as an advanced override.
- Compatible patch PR preparation and protected auto-merge settings. Incompatible
  upgrades remain a separate manual-review path; publication is never granted by
  an admission setting.
- Source setup/readiness beside the chosen value: Ready, Needs source setup,
  Waiting for CI, Pending coordinator application, or Failed, with the actual
  source revision, cause and available repair action.

Save reports the persisted revision immediately and separately reports when the
coordinator applies it. It never calls a saved setting operationally enabled
while source preparation, installation access, CI or registry evidence prevents
execution. Reads and navigation never mutate GitHub.

## Database and authorization

Extend the retained SQLite database with shared organization defaults,
repository overrides and an append-only change audit. Store validated JSON,
monotonic revision, updated time, numeric GitHub actor, and previous/new values.
Use optimistic revision checks so concurrent administrators cannot overwrite one
another. Configuration survives sessions, browsers, container restarts and the
existing encrypted backup/restore flow; localStorage is not the policy store.

Authenticated same-origin settings reads use the database and synchronized source
readiness. CSRF-protected writes require fresh GitHub authorization: coordinator
administration for defaults, and appropriate repository administration for an
override. A normal read credential or monitoring membership grants no policy
write authority. Return explicit save/conflict/authorization errors and retain
the previous applied policy on a failed save.

## Coordinator integration

The coordinator must consume the same versioned database policy. A UI-only toggle
or a second unrelated allowlist would preserve the present defect.

Prefer a dedicated read-only policy endpoint authenticated with GitHub Actions
OIDC from the exact trusted coordinator repository, main ref, workflow and
audience. Verify signature, issuer, audience and finite token lifetime; cache
issuer keys with bounded refresh. This avoids a new shared long-lived secret.
Only the inventory job needs OIDC permission. Bind its policy revision/digest to
the plan and recheck that revision before a writer runs. A revoked or changed
setting invalidates old admission. An unavailable or invalid policy blocks new
writes explicitly; it does not silently re-enable repository defaults.

The DB owns operator intent. Source-owned preparation owns the mechanical ability
to update manifests, lockfiles, overrides and canonical facts. Effective admission
requires both plus existing source/registry/CI/ownership/permission checks. The
report should expose desired and applied policy revisions and distinguish policy
disablement from missing source capability.

## Migration and delivery

1. Inventory active repositories and exact first-party importer coverage. Use the
   Deno-only exclusion rule, including active paths inside mixed repositories.
2. Qualify broad first-party preparation once in each owning source repository:
   migrate old one-package profiles to the supported workspace profile, include
   every active importer, regenerate canonical facts and preserve patch,
   integrity, frozen-install and source specification checks. New dependency
   additions must keep that coverage complete in ordinary source CI.
3. Add the database schema, revision/audit model and authorized settings API with
   migration/restart/concurrency tests. Seed existing explicit choices without
   presenting them as newly applied coordinator policy.
4. Add the OIDC bridge and coordinator consumption/revalidation before exposing
   operational Save controls. Prove disable/revoke takes effect before a writer
   token is minted and stale plans cannot execute.
5. Add the settings page, repository tab, readiness/repair links and fixture-only
   stories in the real shell. Cover search, inheritance, save, conflict, denied,
   unavailable and pending-application states at wide and narrow widths.
6. Qualify source PRs, API/coordinator regressions, browser/Storybook accessibility,
   PWA/offline/private-cache boundaries, cold image, backup restore and production
   acceptance. Demonstrate a saved setting reaching the coordinator and a real
   compatible update passing its ordinary candidate/main checks.

Desktop's original overlapping changes were inspected and preserved under the
`wip/pre-admission-dependency-intake-20261205` bookmark. They were substantive,
and current main already held the same or newer dependency versions. Its
remaining source migration is held by the private AI SDK projection contract,
not by that old working-copy overlap. Community's current committed lock still
references a local Design Core archive and needs registry/source qualification
and functional PR CI before broad update admission. Other repositories progress
independently; neither gate is classified as deprecated Deno code.
