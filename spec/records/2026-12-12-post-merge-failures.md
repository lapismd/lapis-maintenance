# Merge safety and post-merge visibility

## Scope

LM-ACT-001, LM-GH-001, LM-PR-001 and LM-UI-001/004: block merge and
new auto-merge scheduling with non-passing or incomplete revision checks; collect
recent default-branch operational failures in background; show one Inbox lane
and a repository Overview banner from the same synchronized classification.
Automation settings gains a bounded Design Core ScrollArea.

History is bounded at 100 recent runs per repository and uses the existing
conditional cache. Incomplete history is disclosed and does not prove old
failures resolved. Newer same-workflow/event attempts supersede old observations.
PR and merge-group attempts are excluded from post-merge classification.
Current-head push qualification remains independent of historical failures.

## Focused reproduction

- `pnpm exec vitest run --project unit src/github/merge-safety.test.ts
src/github/post-merge-inventory.test.ts src/maintenance/review/controller.test.ts
src/maintenance/board.test.ts`: 17 failures before implementation, 0 after
  (30 tests initially; additional coverage added for partial-history retirement
  and auto-merge cancellation).
- Fresh merge and auto-merge preflight refuses newly failing checks without a
  write. Cached merge permission cannot bypass the controller or command gate.
- Fixture-only Storybook covers failure navigation, dedicated column assignment,
  light/dark/narrow Overview and disabled merge feedback. Visual review remains
  pending; no visual baseline changes.
- The cold dark Overview exposed an upstream Alert contrast defect; release
  consumes the source-owned Design Core repair through a published npm range.
- Organization settings scroll regression: 1 failure before, 0 after. Initial hosted type checking exposed 6 type errors in new fixture/mapping code; repaired and rechecking. Hosted unit validation found 13 failures across 8 files from earlier merge-policy expectations and summary-only command fixtures; fixtures now supply passing check evidence and policy tests assert the stricter rule. A separate saved-view retirement regression exposed one failure with bounded history; the cache now preserves that unverified item. Hosted Storybook ran 267 stories: 264 passed, with the expected old-package dark contrast failure plus two stories requiring updated failed-check and loaded-eligibility expectations. The exact two story regressions are rechecked separately; final released-dependency validation remains pending.

## Environment

Spec Validator 0.2.2 is the latest registry release. Doctor reports the known
host QMD native ABI mismatch; specification search executes its rg fallback.
Broad checks, browser/PWA acceptance and cold image qualification run on GitHub.

## Temporary packed-consumer reproduction

While npm processed 0.17.1, the exact dark Overview regression used the verified GitHub release tarball from source `f7e5e8b02b6c042008745b8efbf5c42e5a66218a`. This is a temporary validation setup only. Registry manifests and the frozen lockfile must replace the temporary tarball reference before push or deployment.

## Registry dependency

Design Core source and version PRs #118/#119 are merged. npm now serves 0.17.1 with integrity `sha512-v5IAelf0TOKTzJmWt+Bd8hh0iA98xRKSU2yrgg21IDrXCWwktHpe4NfsAZDF0XAHXlMBldXEsVMsDPhrXa3nTg==`, matching the verified tarball exactly. The temporary packed-browser run could not connect to its browser session and produced no test result. The application now uses the normal `^0.17.1` npm range; the temporary file reference is removed and frozen installation passes. Final hosted acceptance remains the gate.

## Final hosted qualification

Run 49037926198 passed format/type/architecture, unit, browser, PWA, hosted server, all 267 Storybook stories and static builds on the published dependency. The final specification gate found one governance bullet at 83 prose words against an 80-word limit; the wording was shortened without changing its contract. The final head is rechecked before merge.
