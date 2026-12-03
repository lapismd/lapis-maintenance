# Lapis Maintenance

[![CI](https://github.com/lapismd/lapis-maintenance/actions/workflows/check.yml/badge.svg)](https://github.com/lapismd/lapis-maintenance/actions/workflows/check.yml)
[![App](https://img.shields.io/badge/app-open-2563eb)](https://lapismd.github.io/lapis-maintenance/)
[![Storybook](https://img.shields.io/badge/storybook-live-ff4785?logo=storybook&logoColor=white)](https://lapismd.github.io/lapis-maintenance/storybook/)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE.md)

A maintenance inbox for GitHub repositories. See pull requests that need review,
failed builds and approval waits in one place, then act on the current revision.
Built with Svelte 5, [Design Core](https://github.com/lapismd/design-core) and
[Repository UI](https://github.com/lapismd/agent-ui).

[Open the app](https://lapismd.github.io/lapis-maintenance/) ·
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

The GitHub Pages app retains personal access token login and direct browser
requests to GitHub. Fine-grained tokens cover one resource owner, and inaccessible
repositories are shown explicitly.

Use repository read access for metadata, pull requests, checks, commit statuses,
Actions and environments. Actions require Pull requests write, Contents write
for merges, Actions write for workflows, and Deployments write plus eligible
environment-reviewer status for protected environment reviews. [Manage GitHub tokens](https://github.com/settings/personal-access-tokens).

“Remember token on this device” stores the token in this browser, separately from
repository data. Use **Disconnect** in the profile menu to remove it and clear the
active cache. Only remember a token on a device you trust.

Online remembered sessions show cached cards while GitHub validates the saved
token. The preview is read-only until authentication succeeds. Existing saved
logins validate once after this update to remember the identity needed for this
startup path. Offline startup continues to show the reconnect screen.

Repository reads use a token-partitioned IndexedDB cache with five-minute
freshness, conditional requests, bounded storage and rate-limit backoff. Fresh
cached details open immediately; manual refresh revalidates them. GitHub actions
always re-read their target. Cached cards remain visible during background refresh,
with an indicator on cards being re-fetched. Memory is the final fallback if
persistent browser storage is unavailable.

The saved board is an attention queue: open PRs, failures, approvals, blocked,
running and unavailable work. Confirmed successful or cancelled workflows are
removed; passing PRs remain until merged or closed. Complete repository refreshes
remove resolved identities and their cached details from all saved selections.
PR and workflow inventories establish completeness independently, so unrelated
optional-resource failures do not block verified cleanup. Partial inventories
and uncertain action outcomes do not prove that work is resolved.

All tokens share one IndexedDB store limited to **25 MiB and 1,000 records**,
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

Open the [live app](https://lapismd.github.io/lapis-maintenance/), then choose
**Install app** when offered or use your browser's install menu. Chrome and Edge
support installation from the address bar. In Safari on macOS, use **File → Add
to Dock**; on iPhone/iPad, use **Share → Add to Home Screen**.

The installed app opens in its own window. Offline startup shows a reconnect
screen; GitHub data and actions require a connection. The service worker caches
only public app assets, separately from the remembered token and IndexedDB cache.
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
manual token testing. It is excluded from hosted Storybook and automated tests.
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

The production build uses `/lapis-maintenance/` and hash navigation. CI deploys
checked main output and fixture-only Storybook to GitHub Pages. PWA tests serve
the real build without server isolation headers and exercise offline startup,
cache exclusions, installation metadata, legacy migration and deferred updates.
Use `pnpm pwa:icons` to regenerate install icons from the Lapis vector logo.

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
forced refresh and detail views. The read-only mirror poller runs roughly every
two minutes; a scheduled account collector revalidates access and refreshes
display resources even with the browser closed. Missing resources wait for a
collection cycle, and stale results retain their observation time with explicit
coverage warnings. Only sign-in and explicit action validation use live GitHub
reads outside those collectors. The standalone Pages app retains its direct
token mode.

Before deployment, capture and restore-check a consistent mirror snapshot and
record the source SHA, immutable image and retained volume names. Roll back by
restoring the prior deployment source/image while retaining the mirror and the
AI-retired Compose configuration; never enable old workers. The Pages origin,
manifest identity and token cache remain separate from the hosted installation.

`LAPIS_BACKUP_EXTRA_RECIPIENT` optionally adds a second public age recipient to
future daily backups without replacing the original key. Recovery keys belong in
the operator's password manager; neither private key enters deployment variables.
A separately named encrypted cutover snapshot must be downloaded and decrypted
with the verified recovery key before changing the deployment source.
