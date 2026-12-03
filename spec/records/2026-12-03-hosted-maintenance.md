# Server-backed Maintenance qualification

The hosted root app and Pages token app compose the existing Maintenance screens
and controllers through separate host ports. Server sessions retain OAuth tokens
outside browser state; commands preserve the existing fresh provider preflight.

## Functional regressions

- `src/maintenance/request-identity.test.ts`: one failure before unique request IDs, zero after, including controller recreation.
- `tests/hosted.pw.ts`: cold image import initially failed because bundled CommonJS required a Node loader; the root asset server then exposed omitted font types during precache, repaired at its source.
- Root PWA functional failures reduced from three to zero: workspace-fragment offline reload now matches the public shell, initial installation no longer advertises an inert update, and the authenticated fixture supplies the actual review-resource contract.
- `server/sync/backup.test.mjs` additional recovery recipient: one failure before, zero after; the existing recipient remains supported.

- `server/auth.test.ts` malformed workflow discovery: one failure before input validation, zero after; invalid identifiers never become provider paths.

## Source and consumer evidence

- `pnpm check`: zero type errors or warnings, formatting and source budgets pass.
- `pnpm test`: 299 unit tests passed; the retained sync/fleet/backup lane has 13 passing native Node tests after additional-recipient support.
- `pnpm test:browser`: 44 tests passed, including hosted-session authority, cache retirement and no Pages credential access.
- `pnpm test:storybook`: 232 interaction/accessibility tests passed; fixture-only static Storybook build passed.
- `pnpm build` and `pnpm test:pwa`: Pages static build and seven PWA tests passed.
- `pnpm build:hosted`, `pnpm build:server`, `pnpm test:hosted`: cold root build and four browser tests passed, covering install metadata, offline/cache exclusions, explicit updates and a populated Maintenance inbox with explicit controls.
- `pnpm spec:check --base main@origin`: validation, source audit, mdBook and mapped spec-first gate passed.

## Operational preparation

Production AI services were retired separately before cutover. Only dashboard,
read-only poller and encrypted backup remain, and provider/operations credentials
were emptied and disabled in the deployment environment.

A consistent production mirror was copied and migrated twice in isolation;
integrity passed and all 1,154 PR records and 31 repository observations survived.
The old scope includes one inaccessible repository; discovery in the replacement
uses the dedicated credential's accessible organization inventory.

The existing encryption recipient remains retained. An additional recovery key
was saved to the operator's password manager; its protected local operator copy
remains retained because password-manager readback timed out. A separately named
dual-recipient encrypted cutover backup was downloaded, decrypted and
integrity-checked before deployment. No private key, token, database snapshot or
deployment secret enters source or images.

The immutable Linux image, production rollout, live GitHub sign-in and installed
host acceptance are qualified separately after hosted CI. Screenshot comparisons
and visual-baseline changes are excluded.

## Production cutover

- PR #29 merged exact checked head `2fea09d587971d416232a93e91aab512d1d2f568`.
- Main revision `9d1aae55aec90a1ce5d07c17f69d0eaa37651734` passed check, cold image acceptance/publication and Pages deployment in Actions run `47186742281`.
- Qualified image: `ghcr.io/lapismd/lapis-maintenance@sha256:cda966be09069fa11e880f83ebd2020a1e0d19bffa675bbffa5271e32da029a8`. The production host pulled it and its revision label matches main.
- Before cutover, an isolated copy of the restored mirror ran this image's read-only poller against live GitHub. All 31 accessible repositories refreshed with zero synchronization failures and 221 cached provider responses; database integrity passed. The isolated poller was stopped before production deployment.
- Coolify resource `yryp3sclksmdf5bhyldymkv7` now uses `lapismd/lapis-maintenance` main. Deployment `qilc3ebxh5pz6vwpy9xlmxrp` finished at 19:44 UTC on 2026-12-03. Its existing GitHub integration could read the public source without expanding installation permissions.
- Production runs only dashboard, poller and backup on the qualified digest. Dashboard health is healthy and its only volume is the retained `yryp3sclksmdf5bhyldymkv7_mirror` at `/data`; historical review/operations volumes remain intact and unmounted.
- Public `/readyz` and `/freshz` return 200; freshness reports all 31 repositories. Anonymous `/api/session` returns 401 with `no-store`. Root manifest and worker return their correct content types, and old item URLs redirect into Maintenance hash routes.
- Brave visibly presents the existing Maintenance login card, GitHub sign-in, and PWA installation controls. The hosted OAuth flow reaches GitHub's repository-consent screen. Expanded consent and signed-in production acceptance remain pending the user's action-time approval.
- The replacement backup service found today's existing immutable daily object. A separately named live snapshot, `mirror-maintenance-live-2026-12-03.sqlite.age`, was encrypted to both recipients through the replacement container and uploaded to the existing off-host destination. Download and decryption with the new operator key passed integrity checking, retaining 1,165 PR records and 31 successful repository sync records. Historical daily archives were unchanged; future daily snapshots include both recipients.

The prior AutoCraft image and source, AI-retired Compose definition, retained
volumes and verified cutover snapshot remain available for rollback. No real
reviews, comments, merges or workflow dispatches were issued for qualification.
