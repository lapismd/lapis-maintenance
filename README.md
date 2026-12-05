# Lapis Maintenance

[![CI](https://github.com/lapismd/lapis-maintenance/actions/workflows/check.yml/badge.svg)](https://github.com/lapismd/lapis-maintenance/actions/workflows/check.yml)
[![App](https://img.shields.io/badge/app-open-2563eb)](https://autocraft.lapis.md/)
[![Storybook](https://img.shields.io/badge/storybook-live-ff4785?logo=storybook&logoColor=white)](https://lapismd.github.io/lapis-maintenance/storybook/)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE.md)

A maintenance inbox for GitHub repositories. See pull requests that need review,
failed builds and approval waits in one place, then act on the current revision.
Built with Svelte 5, [Design Core](https://github.com/lapismd/design-core) and
[Repository UI](https://github.com/lapismd/agent-ui).

[Open the app](https://autocraft.lapis.md/) ·
[Explore Storybook](https://lapismd.github.io/lapis-maintenance/storybook/)

## What it does

- An inbox, Kanban board and activity view across your selected repositories.
- Search, multiple repository/status filters, grouped linked checks and a PR
  workspace with Overview, Checks and lazy Activity tabs.
- PR reviews, merges, draft readiness, workflow approvals, reruns and cancellation,
  with one-click activation and current-target verification.
- Environment approval/rejection and manual workflow dispatch with typed inputs,
  explicit branch/tag selection and one submission bound to the commit/definition.
- GitHub's repository rules and permissions remain authoritative. Dispatch and
  review acceptance are reported separately from workflow/publication success.

Open **Run workflow** in the header to choose a repository, an active manual
workflow, and an explicit branch or tag. The app reads its declared input schema
and rechecks the commit and definition before submitting once. The repository's
`Maintenance action acceptance` workflow is a no-op for designated test
environments; it never checks out code, reads secrets or publishes.

## Connect GitHub

The [hosted app](https://autocraft.lapis.md/) uses GitHub sign-in, server-owned
credentials and synchronized repository data. Explicit actions use your GitHub
identity after fresh permission and target checks. Its server discovers accessible
`lapismd` repositories with a separate read-only credential and displays existing
post-merge/default-branch CI without AI queues or automated repair.

The standalone GitHub Pages token app is retired. Its entry point opens the
hosted app, preserving the selected workspace fragment and removing the old saved
token and public asset worker. Install the hosted app, then remove the previous
Pages installation. Storybook remains fixture-only on Pages.

The browser reads same-origin server observations and keeps an account-partitioned
cache; it never receives OAuth credentials or contacts the GitHub API. Commands
always validate current signed-in-user permission and the immutable target on the
server. Failed reads settle with a visible explanation and Retry control.

The saved board is an attention queue: open PRs, failures, approvals, blocked,
running and unavailable work. Confirmed successful or cancelled workflows are
removed; passing PRs remain until merged or closed. Complete repository refreshes
remove resolved identities and their cached details from all saved selections.
PR and workflow inventories establish completeness independently, so unrelated
optional-resource failures do not block verified cleanup. Partial inventories
and uncertain action outcomes do not prove that work is resolved.

Account partitions share one IndexedDB store limited to **25 MiB and 1,000 records**,
with a **1 MiB limit per record** including its key. Database/index and browser
overhead are additional. Records expire after **24 hours**, with cleanup
during reads, writes and minute maintenance. Active legacy caches migrate through
this policy; expired inactive legacy stores are removed when unlocked.
Each memory fallback is capped at **25 MiB/1,000 records**, and synchronous
detail/resource previews at **5 MiB/100 entries** per preview cache.
Historical Activity and raw workflow/GraphQL inventories use only a **2 MiB,
100-response, five-minute session cache**. Compact branch-health summaries remain
available independently. These limits exclude the public offline app assets.

## Install the app

Open the [live app](https://autocraft.lapis.md/), then choose
**Install app** when offered or use your browser's install menu. Chrome and Edge
support installation from the address bar. In Safari on macOS, use **File → Add
to Dock**; on iPhone/iPad, use **Share → Add to Home Screen**.

The installed app opens in its own window. Offline startup shows a reconnect
screen; GitHub data and actions require a connection. The service worker caches
only public app assets, separately from the server session and IndexedDB cache.
It excludes authenticated responses, repository data and Storybook.

When a new version is ready, choose the **Update** arrow. Updates wait so they do not
interrupt forms or running commands. Installation and storage are per browser
profile and origin.

## Development

Use Node **24.15.0** and pnpm **10.34.5**.

```sh
pnpm install --frozen-lockfile
pnpm dev          # app: http://127.0.0.1:7511
pnpm storybook    # fixtures: http://127.0.0.1:7510
```

The local-only **Maintenance/Live → GitHub session** story mounts the production host for
manual hosted-session testing against a local server. It is excluded from hosted Storybook and automated tests.
Never put real tokens in fixtures, args or screenshots.

```sh
pnpm check
pnpm test
pnpm exec playwright install chromium
pnpm test:browser
pnpm test:storybook
pnpm build
pnpm test:pwa
pnpm build-storybook
pnpm spec:check
```

The production build uses `/` and hash navigation for the hosted OAuth PWA.
`pnpm build:pages` builds the retired entry point; CI publishes its migration page
and fixture-only Storybook. `pnpm test:hosted` checks installation, offline/cache
isolation and explicit updates; `pnpm test:pwa` checks Pages migration.
Use `pnpm pwa:icons` to regenerate install icons from the approved transparent
Maintenance logo; see [logo asset provenance](docs/maintenance-logo.md).

## Architecture and specifications

The host owns credentials, adapters, persistence and controller lifetime.
`MaintenanceController` owns dashboard state; read and command ports allow the
same screens to run against GitHub or disposable in-memory Storybook fixtures.
Public Design Core and Repository UI components provide the shell, Kanban,
profile, grouped checks and PR panels.

See the [implementation plan](PLAN.md), [canonical specifications](spec/src/SUMMARY.md),
[verification map](spec/src/verification.md), [component catalog](catalog/components/README.md)
and [third-party notices](THIRD_PARTY.md). Work is delivered in reviewed slices.

## License

[AGPL-3.0-or-later](LICENSE.md).

## Hosted build and deployment

`pnpm build:hosted` builds the same UI for `/`; `pnpm build:server` bundles the
API, read-only poller and backup service for Node 24. `pnpm test:server` and
`pnpm test:hosted` cover the server boundary and built root PWA. CI qualifies the
cold Docker image and publishes `ghcr.io/lapismd/lapis-maintenance` on checked main.

The existing Coolify application `yryp3sclksmdf5bhyldymkv7` keeps its OAuth and
backup configuration and its explicitly named mirror volume. Set runtime-only
`LAPIS_MAINTENANCE_IMAGE` to the qualified `ghcr.io/lapismd/lapis-maintenance@sha256:…`
digest before deploying `docker-compose.yaml`. Never provide secrets at build time.
The dashboard receives OAuth/session secrets, the poller receives only its read
token, and backup receives its existing encrypted off-host destination settings.

The cutover requires GitHub sign-in again with repository consent; previous
AutoCraft sessions are not imported. The old authentication database and review/
operations ledgers remain intact, with no worker mount or execution path.
Readiness is `/readyz`; `/freshz` reports stale/incomplete synchronization.

Hosted display requests read synchronized SQLite observations only, including
forced refresh and detail views. Signed GitHub webhooks enqueue targeted refreshes;
a five-minute reconciliation sweep catches missing deliveries. The account
collector revalidates access and collects subscribed resources, reusing shared
provider facts without sharing account permissions or environment eligibility.
New subscriptions wake collection promptly; unopened reviews are not prefetched.
Dormant item subscriptions stop refreshing after fifteen minutes without a read.
Only sign-in, scheduled collectors and explicit command validation contact GitHub.

Set runtime-only `LAPIS_GITHUB_WEBHOOK_SECRET` on the dashboard, then configure an
organization or repository webhook to `https://autocraft.lapis.md/hooks/github`,
with JSON payloads and TLS verification enabled. Subscribe only to the events in
`server/github-webhook.ts`. Use a dedicated hook rather than changing another
GitHub App's delivery URL. HMAC SHA256 is checked against bounded raw bytes;
unique deliveries are persisted before acknowledgement. Payloads never execute
commands. Durable generation tracking coalesces storms and preserves changes
arriving during collection. Provider cooldown, repository backoff and the catch-up
sweep survive restarts. `/freshz` includes aggregate webhook receipt/queue status;
webhook availability does not by itself prove repository freshness.

Before deployment, capture and restore-check a consistent mirror snapshot and
record the source SHA, immutable image and retained volume names. Roll back by
restoring the prior deployment source/image while retaining the mirror and the
AI-retired Compose configuration; never enable old workers. The retired Pages entry transfers no credentials or cached account data to the hosted origin.

`LAPIS_BACKUP_EXTRA_RECIPIENT` optionally adds a second public age recipient to
future daily backups without replacing the original key. Recovery keys belong in
the operator's password manager; neither private key enters deployment variables.
A separately named encrypted cutover snapshot must be downloaded and decrypted
with the verified recovery key before changing the deployment source.
