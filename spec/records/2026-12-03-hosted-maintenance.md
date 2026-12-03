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
is held in the operator's password manager, and a separately named dual-recipient
encrypted cutover backup is downloaded, decrypted and integrity-checked before
deployment. No private key, token, database snapshot or deployment secret enters
source or images.

The immutable Linux image, production rollout, live GitHub sign-in and installed
host acceptance are qualified separately after hosted CI. Screenshot comparisons
and visual-baseline changes are excluded.
