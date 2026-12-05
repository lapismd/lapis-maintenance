# Server events and hosted-only UI qualification

This implements the approved server-only direction, durable signed webhook
invalidation, five-minute recovery sweep and subscription-only account resources.
The supplied Maintenance logo has a transparent master and reproducible favicons,
Apple touch, regular and separately padded maskable PWA assets.

Focused regressions cover raw signatures, tampering, bounded payloads, delivery
replay, excluded scope, durable restart/cooldown, racing events, shared facts,
account permissions, derived cache invalidation and dormant subscriptions.
A two-repository shared inventory requires only two account metadata requests
instead of repeating inventory reads; a warm reopening makes zero provider calls.
Existing synchronized HTTP display acceptance still prohibits provider calls.

Retiring the token app initially produces four expected failures in the old
production-entry browser tests. Their hosted replacements preserve merge and
auto-merge targets and one-write assertions, real IndexedDB restoration, theme
and sign-out coverage. The first replacement run finds one wrong test expectation
(the merge method belongs in command inputs), then an async sign-out assertion;
both are corrected at their contract boundary. The four focused tests pass with
zero failures. Pages migration passes 3 cases; hosted PWA passes 4 cases including
manifest icon dimensions, installation, private-cache exclusion, offline reload,
explicit update activation and authenticated commands.

Full local results before the final dormant-subscription regression: 335 unit,
13 sync/backup, 54 browser and 253 Storybook interaction/accessibility cases pass.
A local Storybook build encountered disk pressure and requires a fresh isolated
build; no functional assertion or threshold was relaxed. Exact source/image and
production webhook activation remain release gates. Final receipts are appended
after completion; this document alone does not claim production activation.

Final local qualification: 336 unit and 13 sync/backup tests, 54 browser tests,
253 Storybook interaction/accessibility cases, isolated Storybook static build,
3 Pages migration and 4 hosted PWA cases pass, alongside type/source-boundary
checks and the canonical specification gate. The Storybook build's sole ENOSPC
failure is resolved by its cold isolated rerun; no product failure remains.

The pre-schema-change production snapshot was uploaded with both existing age
recipients as `mirror-maintenance-events-2026-12-05.sqlite.age` (22,812,378 bytes;
SHA256 `28697a45cfe2fe690a1ad0dbea24beec2415ee6ef3f5a3abd9cecfb1eabb1327`).
An independent local decrypt/restore reports `quick_check=ok` and 12 tables;
plaintext was removed with its disposable restore directory. The recovery key
and webhook secret remain in operator custody outside source and deployment images.

## Production acceptance

PRs #37–#40 are merged. The final product revision
`2adab8199b4dcc163e09249efbb927980679c4e8` passed every job in Actions run
`47459123580`, including frozen installation, checks, 339 unit and 13 sync/backup
tests, 55 browser tests, 253 Storybook interaction/accessibility cases, static
build, three Pages migration cases, four hosted PWA cases, specification checks,
cold image acceptance/publication and Pages deployment.

Coolify deployment `evy5zhdhu2ypxl790scpn2tm` finished at 01:15:31 UTC on
2026-12-05 using
`ghcr.io/lapismd/lapis-maintenance@sha256:5644ee23e470fb7292ef50f0998276cddb6f8a52c4493b4ed3f4432674c6a755`.
The running dashboard's image and revision label match that checked source.
Only dashboard, read-only poller and backup run; the dashboard is healthy.

Live `/readyz` and `/freshz` return 200 with all 24 retained repositories and
the signed-in account fresh. Dedicated signed webhooks are active on those 24
repositories. GitHub reports real workflow, check-suite and deployment-status
deliveries accepted with HTTP 202; persisted completed generations prove that
Maintenance processed invalidations rather than only acknowledging pings.
Repository collection has zero recorded scheduling failures and no provider
cooldown. The five-minute recovery sweep remains enabled.

The deployed Pages root presents the hosted migration entry, with fixture
Storybook retained. The hosted manifest advertises regular 192/512 and padded
maskable 512 icons from the supplied logo; the worker and icon URLs return the
correct content types. In the signed-in production browser, explicitly applying
the available PWA update reaches version `2adab819` and preserves both the session
and the filtered Operations route. No provider mutation was issued for acceptance.
