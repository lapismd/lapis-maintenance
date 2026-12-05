# Lapis Maintenance agent guide

Read this guide and the owning canonical requirement in `spec/src` before code.
Apply the parent workspace guidance. This repository owns the maintenance UI,
controller, adapters, and hosting configuration; shared component fixes belong
to their owning Design Core or Agent/Repository UI package.

## Hosted replacement — 2026-12-03

The user authorized the server-backed Maintenance replacement and production
cutover at autocraft.lapis.md. The 2026-12-05 user instruction supersedes
the earlier dual-host plan: retire the standalone Pages token app, retaining
fixture-only Storybook and a Pages migration entry point. Production always uses
the hosted OAuth session and synchronized server data.

- Keep one set of presentation components/controllers with injectable host ports;
  server transports, OAuth credentials, durable sync and commands belong in server/.
- The dedicated poller remains read-only; only explicit user commands use server-held
  GitHub user authorization with the existing fresh preflight and immutable targets.
- Both deployments exclude AI queues/workers; retain the old fork and ledgers only
  as reference and never restore workers during rollback.
- Qualification includes hosted PWA installation/offline/update and Pages migration, hosted server tests, cold image acceptance,
  normal functional/accessibility lanes and the specification gate; no screenshots.

## Current follow-up boundary — 2026-11-14

The user approved continuing the reviewed UI into the real application on
2026-11-14 and explicitly requested implementation of the remaining plan,
pushing and merging when green. R2–R4 are authorized together; separate slice
review stops no longer apply to this follow-up. Keep components in this
repository, replace fixture ports with live adapters, preserve session/cache and
command authority boundaries, and qualify hosted CI, the server PWA and Pages migration after merging.
Automatic and published Storybook stays fixture-only; the local live story is
for manual acceptance. The user also explicitly included the original release slice and manual workflow
dispatch in this continuation.

- `PLAN.md` records the complete approved plan and slice gates. Implement only
  the current authorized slice. Slice 1 is approved. Slice 2 authorizes token
  login, remembered local credentials, live read-only GitHub adapters and a
  token-partitioned IndexedDB cache. The user subsequently authorized Slice 3
  PR/CI writes through the live app/story; stop before Slice 4 release actions.
  The user also explicitly authorized publishing required dependencies, pushing
  the completed changes and deploying the live app to GitHub Pages. The user authorized Slice 5 PWA installation/offline work on 2026-11-11;
  Slice 4 environment reviews and manual dispatch are now authorized.
- Search with `pnpm spec:search --semantic "topic"` before reading specs;
  use the CLI's executed rg fallback only when QMD is unavailable.
- Update the owning requirement and verification evidence with protected code.
  Future requirements stay planned until implemented and verified.
- Use public Design Core AppShell and controls, native CSS and public tokens.
  Keep host credentials, effects, and controller lifetime outside presentation.
- Production code cannot import catalog fixtures. Mounting and reads never
  write. The 2026-11-15 approved policy makes action buttons final: only permanent
  deletion requires confirmation; comments/change requests and dispatch use one
  input-form submission. Commands retain immutable targets and fresh preflight.
- No real token, GitHub transport, backend, bot, deployment or PWA in Slice 1.
  Published Storybook and automated story runs remain fixture-only. The user
  authorized a local-development live-session story that mounts the production
  app for manual token acceptance; it has no token args or automated play.
  Live transport belongs in
  src/github, persistence in src/cache and src/session; credentials never enter
  controller state or the data cache. The app worker caches public versioned assets only; private data remains in IndexedDB.
- Keep new production files within 300 counted lines, stories within 400 and
  tests within 500. Split by responsibility.
- Run exact changed tests first, then all repository check, test, Storybook
  interaction/accessibility, static build, and spec lanes. Keep failures in
  evidence. Do not compare screenshots or update visual baselines.
- Use Jujutsu; preserve unrelated work and commit verified slices unsigned.
  Never commit secrets or local loader/editor configuration.
