# Hosting and offline behavior

A normal card selection renders the last synchronized details and check results immediately. Workflow attempt identity, repository authorization and stale-action restrictions remain enforced; explicit refresh may await server data without blanking the retained card.

Visible hosted pages read the stored server snapshot each minute and catch up on
focus, page restoration, visibility, online and resume events with coalesced
wakeups. These reads do not invoke GitHub. New snapshots update selected card
resources and remove finished selections without requesting retired resources.

Restoring a retained database backup preserves the exact automation policy,
actor audit and coordinator application revision alongside existing mirror data.

Shared automation settings and their append-only audit use the retained mirror database and its backup/restore path. The private settings API and OIDC policy lease never enter the service-worker asset cache; GitHub credentials remain server-owned.

Mirror-driven account scans coalesce to one per minute, while new browser subscriptions may wake collection after five seconds; account permission observations expire sixty seconds after their original provider validation and are never shared with the mirror or extended by cache reuse. Explicit commands retain fresh preflight.

Background inbox collection persists exact-target card details and checks together before exposure. Explicit browser reads register only optional secondary subscriptions; background publication cannot renew them. Failed retained mirror observations are eligible immediately while per-repository backoff remains authoritative.

Temporary GitHub identity-check failures, including quota exhaustion, retain the encrypted hosted session while failing closed and respecting the provider retry time; invalid credentials still end authorization.

The hosted PWA and retired Pages entry omit deprecated Deno roots from retained presentation and new selection; hosted poller hydration uses the identical retirement policy. No history or user data is deleted as part of retiring these repository views.

## LM-HOST-001 — Retired Pages application

**Requirement.** Pages MUST provide a migration entry to the hosted OAuth app and
fixture-only Storybook under /lapis-maintenance/storybook/, without a token app.

### Acceptance details

- Preserve workspace fragments when opening the hosted root without transferring credentials or private cache data, and provide an accessible manual link when JavaScript is disabled.
- Remove only the Maintenance saved token, public asset caches and registration on online migration; both historic worker URLs retire their app asset cache while unrelated origin data and Storybook remain intact, and offline old installations require connectivity and separate hosted installation.
- Always construct the hosted production session with token adapters confined to reference fixtures and tests; CI separately verifies Pages migration and hosted installation, offline isolation and explicit updates.

## LM-HOST-002 — Hosted Maintenance PWA

**Requirement.** The hosted application MUST use the Maintenance components and controllers at [autocraft.lapis.md](https://autocraft.lapis.md), backed by server data and GitHub OAuth.

Offline shell matching ignores workspace fragments on navigation requests. Initial worker installation never advertises an Update control; only a waiting replacement while the page already has a controller offers explicit activation.

Hosted workflow discovery validates its numeric identity, branch/tag ref and
commit before provider reads, alongside the existing fresh command authority.
Production qualification includes concurrent account resource collection and
atomic shared cache replacement as well as mirror and account freshness.

### Acceptance details

- Root-based manifest with separate regular 192/512 and safely padded opaque maskable 512 icons, Apple touch icon and 32/48 favicons derived from the approved transparent Maintenance logo; public versioned app assets and a public offline shell retain installation, hash routes, themes and explicit deferred updates; APIs and auth routes never enter CacheStorage.
- Pages provides migration and fixture-only Storybook; the hosted browser receives no GitHub credentials or direct provider transport.
- Deploy an immutable Maintenance image into the existing Coolify resource with retained mirror storage, encrypted backups and readiness/freshness checks; AI workers remain disabled during cutover and rollback.
- Hosted display requests use synchronized server resources exclusively; the server-owned account collector runs and shuts down with the host, resumes persisted subscriptions after restart, and never depends on an open browser; pending resources may be polled through the same-origin API without invoking GitHub; this cannot invoke GitHub from the request handler.
