# Dependency action review and guarded recovery

## Evidence and scope

The user requested an explanation of the Notes reconciliation item, an audit of
current actionable work and actions that reduce maintenance effort. The earlier
instruction to push and release completed improvements remains active.

Coordinator evidence: generation 1019, observed 2026-12-04T22:39:29.207Z,
policy `71d5baeb0fc793f034ba0e734551e235e58e946c`, state revision
`c9390a9cbefda0fdbbc0e576ced9331af8d431f7`. This is a dated observation,
not a claim that every listed failure remains current indefinitely. Authenticated
app review also inspected the 22:45 mirror; subsequent read-only GitHub queries
verified the originating run, retained branches, PR heads and failed steps.

The seven retired roots remain excluded from the application. Their retained
coordinator graph entries are not new work to re-enable.

## Why Notes is uncertain

Operation `7229feaf51aeac3d22501560bafc289985823f89a4b75be55b3634e21cec743d`
admitted Design Core 0.13.8 across seven manifests at source
`dcad8e9e26318d43628fccb3e2a8c0c2ec707546` on November 21. Its
[originating writer](https://github.com/lapismd/dependency-automation/actions/runs/44891087721/job/136808104324)
failed in Renovate with `lockfile-error` before a recorded PR outcome. The info
logs do not identify the specific offending lockfile dependency. The missing
optional RE2 module was a warning with a RegExp fallback, not the terminal error.

Two dependency branches remain at their closed, unmerged PR heads:

- `lapis-dependencies/lapis-design-core-compatibility`,
  `40642bea461766cf2eb4664c2d7b3163de7085cf`,
  [PR 96](https://github.com/lapismd/lapis-notes/pull/96).
- `lapis-dependencies/lapis-mira-mde-compatibility`,
  `6a21bbb013cae6fdcfbce61f7b2f132ac0379edc`,
  [PR 99](https://github.com/lapismd/lapis-notes/pull/99).

Closing a PR did not delete its branch. The existing recovery boundary requires
proven empty dependency branch/PR/orphan state, so it must preserve those
commits until an operator reviews/merges/retires that work. Neither refreshing
the mirror nor a normal coordinator replay settles this old write. The existing
preparation scope and publication holds remain independent after recovery.

## Current causes and appropriate repair

| Area                                          | Observed cause                                                                                                                                              | Appropriate action and automation boundary                                                                                                                                                                                                          |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Notes operation                               | Failed November writer plus two retained branches                                                                                                           | Show original operation/run, targets, failed stage and current recovery assessment; review branches before exact guarded recovery                                                                                                                   |
| Notes, Tasks, Docs, Notebook, Desktop, Server | 42 denied package/manifest combinations in source-owned preparation                                                                                         | Reviewed source PRs must extend canonical intake and its checks for compatible supported sets; Notes currently allows only Design Core, and History 0.4 to 0.5 also needs compatibility review                                                      |
| Plugins and Agent UI                          | Ten distinct channel attention items; observed newer versions are untagged relative to the reviewed channel policy                                          | Review source publication/channel evidence and then the exact channel policy; a rerun or blanket latest-version grant cannot supply that review                                                                                                     |
| Notes publications                            | Three manifest verification mismatches and one unknown artifact                                                                                             | Repair/reverify retained publication evidence; do not republish an existing version to clear a display hold                                                                                                                                         |
| Notebook publisher                            | `publisher-contract-unreviewed`                                                                                                                             | Qualify the publisher workflow against its actual source before updating coordinator policy                                                                                                                                                         |
| Terminal plugin                               | Changesets onboarding required                                                                                                                              | Add source-owned Changesets configuration, dependency PR preparation and CI in a reviewed source PR                                                                                                                                                 |
| Desktop dependency                            | `@lapismd/ai` unavailable/unpublished in the public registry graph                                                                                          | Resolve the owning private/runtime dependency contract; do not replace it with a public package merely because the name looks similar                                                                                                               |
| Website writer                                | [Run 47439364307](https://github.com/lapismd/dependency-automation/actions/runs/47439364307), App token mint returned 404                                   | Verify exact repository App installation and permissions; successful mirror/inventory reads do not qualify writer access                                                                                                                            |
| Desktop CI                                    | [Run 47256945505](https://github.com/lapismd/lapis-desktop/actions/runs/47256945505), dependency-audit lane reports blocking DOMPurify advisories           | Fix the owning dependency and requalify private prepared packages; rerunning identical inputs is not the repair                                                                                                                                     |
| Desktop nightly health                        | [Run 47426039598](https://github.com/lapismd/lapis-desktop/actions/runs/47426039598), `recent-failure` references the failing CI above                      | This is health evidence for the same underlying failure; repair CI rather than disabling the freshness gate                                                                                                                                         |
| Desktop Homebrew update                       | [Run 47424889129](https://github.com/lapismd/lapis-desktop/actions/runs/47424889129), CLI release read returned 403                                         | Inspect response/rate-limit and credential scope before retry; the log alone does not prove which caused the 403                                                                                                                                    |
| Tasks release                                 | [Run 45536945270](https://github.com/lapismd/lapis-plugin-tasks/actions/runs/45536945270), npm 0.4.0 tarball verification returned 404                      | Verify registry bytes and source before a bounded verification retry; do not blindly publish again                                                                                                                                                  |
| Beancount npm release                         | [Run 47223786965](https://github.com/lapismd/lapis-plugin-beancount/actions/runs/47223786965), v0.1.4 exact-source guard exits                              | Tag v0.1.4 points to `573a521b0b7c758854294116fe937990dd3ec5ce`, while the attempted source was `6ee15de3db0f2c6c393de82a27fb6c46327b2a64`; implement an explicit already-released/no-op path or prepare a new version, never move the existing tag |
| Beancount registry release                    | [Run 47223787145](https://github.com/lapismd/lapis-plugin-beancount/actions/runs/47223787145), archive includes unsigned or missing files                   | Fix archive/signature completeness in the owning release workflow; do not waive verification                                                                                                                                                        |
| Notebook PR 64                                | [Run 47253412801](https://github.com/lapismd/lapis-plugin-notebook/actions/runs/47253412801), canonical intake managed facts differ after the Tailwind bump | Regenerate/review source-owned candidate facts through the supported updater; preserve the assertion                                                                                                                                                |
| Notebook PRs 60–63                            | Four current heads have green reported checks and await review                                                                                              | Existing individual review/merge controls apply subject to fresh repository protections; this audit does not approve the changes                                                                                                                    |

## Implemented in this slice

- The coordinator assesses only exact unresolved operations named by current
  holds, exercising the existing empty-retry and partial-acceptance guards on
  cloned state without changing writer admission or the ledger.
- Reports include the original source/run, eligible mode or concrete blocker,
  and fixed failure-stage diagnoses from one matching origin job where known.
  Branches present in both inventory lists are counted once.
- The UI keeps the referenced old operation through history compaction, shows
  its targets and origin, and can open the existing reconciliation form with
  exact state/operation/source values; submission is explicit and still uses
  fresh workflow/commit preflight and all coordinator guards.
- App-access failures can open the existing repository-scoped read-only App
  readiness workflow; this neither grants installation access nor qualifies
  write permissions. Historical failure is not a permanent recovery veto.
- Stale, unavailable, invalid or foreign recovery evidence cannot prepare a
  retry. Opening or mounting the UI performs no write.
- Publication proof failures and missing Changesets onboarding get specific
  instructions; each channel/publisher item links its exact policy independently
  of the row's primary attention item.

## Further automation worth implementing separately

1. Persist exact per-repository writer outcome receipts after failed matrix jobs,
   before the next hourly scan, so the app can distinguish admission from actual
   execution immediately; keep immutable operation/run/source identity.
2. Add a reviewed branch-retirement command that archives/preserves the exact
   head and revalidates closed-PR ownership and current source before retirement;
   do not automatically delete branches on PR closure.
3. Produce source-owned configuration PRs for compatible preparation scope and
   Changesets onboarding, with the affected consumer's full checks; never let
   coordinator policy manufacture an executable source contract.
4. Automate verification-only publication repair and already-published no-op
   handling after exact artifact/source checks, retaining all signing and npm
   immutability gates.

Validation and hosted release receipts are recorded with the owning PRs. No
screenshots or visual baselines are changed.
