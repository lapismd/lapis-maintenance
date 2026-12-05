# Hosting and offline behavior

Temporary GitHub identity-check failures, including quota exhaustion, retain the encrypted hosted session while failing closed and respecting the provider retry time; invalid credentials still end authorization.

Both PWA hosts omit deprecated Deno roots from retained presentation and new selection; hosted poller hydration uses the identical retirement policy. No history or user data is deleted as part of retiring these repository views.

## LM-HOST-001 — Static Pages PWA

**Requirement.** The application MUST be installable as a static GitHub Pages PWA under
/lapis-maintenance/, with fixture-only Storybook under /lapis-maintenance/storybook/.

### Acceptance details

- Hash navigation, manifest identity/start URL/scope, icons and assets respect the Pages base; supported browsers offer installation, and documented browser installation covers other platforms.
- One worker supplies isolation headers and caches only the versioned public app asset inventory; authenticated requests, credentials, repository data, unknown URLs and Storybook never enter CacheStorage, and offline startup shows a reconnect shell without authentication or cached account data.
- Bound isolation bootstrap waiting and reloads, including delayed worker registration, migrate the former isolation worker, and keep updates waiting for explicit reload without interrupting forms or commands, exposed as an accessible borderless icon-only Update control with a filled up arrow; preserve older clients, prune obsolete asset versions once they are no longer needed, and cache only the app's own assets.
- Pinned CI verifies installation metadata, subpaths, hash/reload, offline/cache boundaries, settled reconnect authentication, migration and deferred updates before publishing checked main output; closed-app monitoring and a hosted service remain deferred; limited individually validated batches are governed by LM-ACT-003.

## LM-HOST-002 — Hosted Maintenance PWA

**Requirement.** The hosted application MUST use the same Maintenance components and controllers as Pages at [autocraft.lapis.md](https://autocraft.lapis.md), backed by server data and GitHub OAuth.

Offline shell matching ignores workspace fragments on navigation requests. Initial worker installation never advertises an Update control; only a waiting replacement while the page already has a controller offers explicit activation.

Hosted workflow discovery validates its numeric identity, branch/tag ref and
commit before provider reads, alongside the existing fresh command authority.
Production qualification includes concurrent account resource collection and
atomic shared cache replacement as well as mirror and account freshness.

### Acceptance details

- Root-based manifest, public versioned app assets and a public offline shell retain installation, hash routes, themes and explicit deferred updates; APIs and auth routes never enter CacheStorage.
- Pages retains its subpath, token mode and fixture-only Storybook, while the hosted browser receives no GitHub credentials.
- Deploy an immutable Maintenance image into the existing Coolify resource with retained mirror storage, encrypted backups and readiness/freshness checks; AI workers remain disabled during cutover and rollback.
- Hosted display requests use synchronized server resources exclusively; the server-owned account collector runs and shuts down with the host, resumes persisted subscriptions after restart, and never depends on an open browser; pending resources may be polled through the same-origin API without invoking GitHub; this cannot invoke GitHub from the request handler.
