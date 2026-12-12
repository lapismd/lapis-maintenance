# Background refresh and finished-target retirement

The live browser retained a Workflows version PR while the synchronized server
snapshot at 14:17 UTC on December 12 already contained no Workflows attention
items. A manual stored-data read changed the board from 52 to 38 items. The
status log also contained a failed-resource message after earlier actions.

The browser now reads stored snapshots each minute and catches up on focus,
restoration, visibility, online and resume events. Hosted snapshot publication
reconciles independent selected review resources even when old checks are
terminal, and finished selections clear their workspace route. Complete current
kind-specific inventory retires old resource subscriptions and returns HTTP 410
for finished targets rather than repeatedly collecting missing resources.

Explicit commands enqueue a coalesced affected-repository refresh in the
background; provider backoff remains authoritative. A display invalidation
failure cannot replace an already recorded command result.

Before implementation, six focused snapshot/selection/wakeup regressions and two
command-collector regressions failed. All twelve tests in those four focused
files now pass. Applying the initial route also runs without subscribing its
mounting effect to selected-resource mutations. The exact browser regression
reproduced one Svelte maximum-update-depth failure before isolating initial route
application from effect tracking; the identical target now passes in a fresh
browser run. Local validation is limited to reproducing reported failures.

The service monitors 29 accessible repositories including lapis-plugin-workflows,
with the reviewed Deno exclusions retained. The organization coverage audit also
identified private repositories outside the service credential's access; those
grant changes remain separate from this application fix. No credentials or
permission changes are committed.

Spec Validator 0.2.2 is the latest registry release. Doctor reports the existing
global QMD Node ABI mismatch; specification discovery used its executed fallback.
Full checks, browser, PWA, Storybook, specification and cold-image qualification
run on GitHub. No screenshots or baselines are changed.
