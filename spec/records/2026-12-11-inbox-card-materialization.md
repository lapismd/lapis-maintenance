# Inbox card materialization

The December 11 report requires ordinary card selection to render stored check
results immediately; only explicit refresh may wait for newer evidence.

Production at 593a91b5 reproduced six pending HTTP 202 responses and one HTTP 503
before the selected Desktop PR99 checks appeared. The browser used only the
same-origin server, but the server registered unopened resources on selection.
The account inbox discarded already-collected PR checks when storing summaries.

The inbox now retains matching primary card details in its existing bounded
account snapshot. PR checks reuse the batched inventory; actionable workflows
load one paginated exact-attempt job result shared by their workflow/deployment
cards. Optional activity remains subscribed. No HTTP display handler calls
GitHub, and explicit commands keep their fresh independent preflight.

Initial functional regression:

```sh
pnpm exec vitest run --project unit server/inbox-previews.test.ts
```

Before: 2 failures. After: 2 passes. The tests cover collection before any card is
opened and synchronous first selection without a selection HTTP/provider read.
Additional tests cover account/repository filtering, changed-attempt rejection,
stale check visibility and disabled stale review/merge authority. The focused
combined run passes 5/5 tests.

The shared provider cache now includes exact-attempt job routes; its focused
regression changed from one failure to one pass. A separate passing regression
proves completed attempt jobs are reused during two forced inventory scans,
current branch reads remain fresh and a replacement attempt loads new jobs.
Completed jobs reuse the existing bounded cache for at most one day without
aging current source validation. The architecture budget check passes after
extracting the complete-card freshness predicate.

Hosted TypeScript checking found three diagnostics in the new projection's
inferred metadata type. The identical local Svelte diagnostic reproduced all
three; explicitly preserving observation and failure fields reduced this to
zero errors and zero warnings.

The hosted unit suite then reported eight failures across four files: legacy
fixtures labeled summary-only views complete and omitted the now-eager job
endpoint. The same four local files reproduced eight failures; complete-view
fixtures now include their card details and actionable-workflow fixtures provide
exact-attempt jobs. All twelve affected tests pass, retaining the existing
assertions and adding an assertion that resolved workflows never load jobs.

The hosted browser lane found one timeout in the legacy cache-detail fixture,
which blocked collection while supplying a summary-only view. Its complete-view
fixture now includes the matching detail, preserving its immediate rendering,
blocked network and disabled stale-command assertions. The local reproduction
could not connect its Vitest browser session, so GitHub must verify this target
and the full browser lane.

The source uses released Deno-free Spec Validator 0.2.2 from the registry.
Full check, unit, browser, Storybook/accessibility, PWA, hosted, specification
and cold-image qualification run in GitHub; production acceptance is pending.
No screenshots or visual baselines were changed.
