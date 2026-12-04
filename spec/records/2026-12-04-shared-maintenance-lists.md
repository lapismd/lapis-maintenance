# Shared maintenance lists and repository navigation

The user requested GitHub-style shared list chrome for Operations publications
and repository landing-page queues/releases, then requested leading checkbox
selection icons, in-app repository links, smaller publication side insets, useful
publication metadata and remembered table views. The explicit review boundary is
local Storybook before any PR. No push, PR, merge or deployment is included.

One production list/header/row family owns borders, counts, dropdown filters,
sorting, shown fields and compact/expanded density. Filtering, sorting and row
mode changes use stored observations. Hosts inject preferences; production uses
bounded validated table/repository-scoped browser preferences, and automated
stories use independent memory ports. Only view choices are saved.

Repository filters and settings replace their leading icon when selected without
adding a second tick. Repository-name links preserve canonical internal hash
routes and the owning host's workspace close/navigation flow; immutable GitHub
resource links remain external. Publication lists start just after the timeline divider with a small gutter
and no extra right inset; the sidebar version aligns with the subtitle.

The coordinator companion adds optional npm publication and registry-observation
dates only for exact current registry version/integrity matches. The consumer
validates dates and renders exact-date-accessible RelativeTime metadata; legacy
receipts show unavailable publication dates. Dates do not substitute for proof
or change immutable durable receipts or admission gates.

Regression baseline: three list browser cases failed before implementation; the
selection-icon and internal-link stories each failed once at their old boundary;
the optional-date parser case failed before validation. Focused follow-up passed
five list/preferences browser cases, three preference unit cases, eight report
parser cases and seventeen table/picker/settings Storybook interactions with
accessibility enabled. A real browser remount restores density, filters, sort and
shown fields from browser storage. Coordinator inventory/planner date regressions
failed twice before implementation and all 34 directly affected cases then pass.

During development the normal accessibility gate found a selected-count/name
mismatch, which was fixed in the trigger. The new hidden-filter test found and
fixed a synchronous state-ordering bug. Public ToggleGroup is prebundled to avoid
cold optimizer reloads. No assertions, accessibility rules or baselines were
weakened. Final broad qualification is recorded below before local commit.

Spec Validator remains the latest Deno-free 0.2.1. Doctor reports one existing
global QMD native-ABI mismatch; semantic searches use its reported rg fallback.
No global tooling or local loader configuration was changed.

Final local qualification: normal check passes with zero Svelte errors/warnings;
317 unit and 13 native sync/backup cases, all 52 browser cases, and all 244
Storybook interaction/accessibility cases pass. Both application builds, static
Storybook, seven Pages PWA cases, four hosted PWA cases and the canonical spec
gate pass. Existing Activity CSS minifier and large-chunk build warnings remain
unchanged. Source backup, offline/update and account-data boundaries stay intact.

The subsequent manual review identified the timeline crossing the widened table
and centred version text. Two exact geometry checks failed before the final
inset/alignment change and pass afterward. The complete affected UI qualification
passes again after these CSS changes before committing locally.

The coordinator companion passes all 34 directly affected cases and its source,
format, pinned-workflow, generated native Renovate configuration and spec checks.
Its full macOS run is 673/686 passing with the same thirteen Linux-only verifier
and native artifact failures as the retained baseline; no new failing test name
was introduced. Linux CI remains pending until the requested pre-PR review.

The coordinator companion is committed locally at `ef293de325b58aa9fefcbf9f870a131173efda69`. Both repositories
remain unpushed for the requested Storybook review.

The searchable-filter follow-up first fails its exact long-list browser case
because the old dropdown has no search combobox (one failure). The shared filter
now composes public Command View and Popover controls, with keyboard selection,
leading selection icons, multi-select, an empty-search message and an always
available reset/sort footer. Search is transient; saved filter and sort
preferences retain their existing table scopes. Qualification follows below.

Final searchable-filter qualification: the exact long-list regression passes
(one functional failure before, zero after), all five directly affected browser
cases pass, and twelve table stories pass with accessibility enabled. During
development an absent-option assertion used a visibility-only locator; it now
asserts absence explicitly. The 36-package review story additionally proves
multi-select, selected-state semantics, no-match recovery and query clearing on
close without losing selections. The real browser-storage remount still restores
selected filters and sort order with the new controls.

Normal check passes with zero Svelte errors/warnings. All 317 unit, thirteen native
sync/backup, 53 browser and 245 Storybook interaction/accessibility cases pass.
Both app builds and static Storybook pass, retaining the existing Activity CSS
and chunk-size warnings. The spec gate passes after adding the mapped session
preference requirement alongside its remount test. No accessibility rule or
visual baseline changed. The local review is open at
`http://127.0.0.1:7510/?path=/story/maintenance-tables--searchable-filters`;
push, PR, merge and deployment remain paused for user review.
