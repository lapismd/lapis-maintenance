# Operations status tag overflow

Operations timeline rows now consume the published Design Core 0.13.7 TagList
without copying its fitting, popup, focus or chip implementation. Coordinator
status stays first, followed by current GitHub status and the attention category;
semantic tones and icons retain the previous state distinctions. The dropdown
is a sibling of the disclosure button and cannot accidentally open the operation.
The existing accessible row name retains its title, reason and status context.

The public entry is prebundled in the app, browser tests and Storybook. No shared
package source, manifest range or visual baseline changes. A fixture helper keeps
the existing Operations story within its file budget and checks the category in
its measured inline row or the all-tags popup, excluding inert measurement probes.

Before the change, the exact Operations browser targets pass 7 cases and the
Operations story family passes 19 cases, with zero failures. The added narrow
regression initially identifies one width-allocation failure; after adjusting the
host layout it passes alongside all 7 existing browser cases. It verifies the
public component, complete tag order, no nested button, no accidental expansion,
popup closing/focus return and automatic restoration of inline tags when widened.
The first story run finds 14 failures (row visible-label accessibility and one
old inline-only category expectation); explicit visible whitespace repairs the
accessible-name boundary and the category assertion now exercises real overflow.
No accessibility rule, assertion threshold or provider authority is weakened.

Full repository and exact-head hosted release evidence is recorded by the final
PR gates; production acceptance follows its immutable-image deployment.

Production acceptance is complete on the qualified `2adab819` image described in
`2026-12-05-server-events-qualification.md`. At a 500px viewport, the real
Design Core status group retains the first tag and exposes the remaining tag in
its dropdown. Opening and closing the dropdown preserves the collapsed operation
and returns focus to its trigger. The temporary viewport override was reset.
A fresh focused `src/app/operations-tags.browser.test.ts` run passes one case
with zero failures; final main CI passes all 55 browser and 253 Storybook cases.

## Full heading hover and trailing disclosure

The December 5 follow-up places the chevron at the trailing edge after the tags
using the heading's shared grid. One disclosure button covers the entire heading;
the Design Core tag group remains an independent sibling above it. Hovering the
tag region paints the whole heading, and the dropdown retains its own focus and
expansion behavior.

Before editing, the existing exact browser target passes one case. The added
layout regression produces one failure alongside that passing case, reproducing
the chevron appearing before the tags. After the fix both cases pass, checking
chevron position, full-width disclosure bounds, hover over tags, repeated chevron
activation and independent narrow-width tag overflow. Full local checks pass:
339 unit plus 13 sync/backup, 56 browser, 253 Storybook interaction/accessibility,
static Storybook build, hosted/server builds, four hosted PWA cases and canonical
specification checks. No screenshots or visual baselines are changed.

The separate admission-settings design in
`2026-12-05-admission-settings-plan.md` describes future database/operator policy;
this heading fix does not change repository admission or grant new writes.
