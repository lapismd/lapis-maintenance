# Dashboard

Repository Overview shows a Design Core Alert banner above activity when synchronized post-merge failures exist. The banner names the workflow, default branch, commit, run attempt and observation time, and opens the existing failure details. It is absent from other tabs and from repositories without failures. Inbox has a separate Post-merge failures column without duplicating cards in Failing. Automation settings uses a bounded public Design Core ScrollArea so organization defaults and the repository list remain reachable within the application shell.

Inbox cards and their primary review details travel in one account-scoped snapshot, so selection does not wait for a new provider fetch. New source revisions and workflow attempts cannot inherit a previous target's checks.

Visible pages check stored server data every minute and catch up when restored
or focused. A newer snapshot updates selected cards even after checks stop
running, and completed targets return to the filtered board without a read error.

The latest Deno-only scope restores Node/pnpm Community and Go Nostr Relay to
ordinary synchronized monitoring. Nostr Auth and the retained Deno hosts remain
excluded; historical observations remain preserved.

Operations multi-tag groups use the released Design Core TagList with semantic status tones and measured overflow, keeping the current status first and every tag available in the dropdown at narrow widths. The dropdown is a sibling of the disclosure trigger so interactive controls are never nested.
The disclosure covers the complete heading and places its chevron after the tag group at the trailing edge. Hovering any part of the heading, including tags, highlights the whole row; opening the independent tag dropdown never changes disclosure state.

App navigation, login and offline shell use the approved blue book/quill/gear/wrench Maintenance logo, with a transparent master shared by the PWA asset generator.

Compact inspector approval loading uses a short text status without a skeleton. Failed initial reads keep a visible explanation and Retry control in the affected section.

Recovery details identify the originating admitted operation separately from the
latest planning decision. They explain why no recorded PR outcome blocks replay,
show the originating run and target packages, and distinguish retained branch
review from an eligible guarded retry. The bounded report projection preserves
an explicitly referenced blocking operation alongside latest/previous decisions.

Coordinator source-collection gaps appear once in the expanded attention section with their affected scope, collector-owned remediation and reconciliation retry status. Known public sources link to internal repository pages; unknown/private source coordinates stay opaque. Repository rows show collection waits without duplicating source-code repair instructions. A shared collection problem counts once in navigation and the Inbox summary. Other repository holds remain visible.

The deprecated Deno roots in the reviewed coordinator monitoring exclusion list are absent from defaults, searchable selections, sidebar, Inbox and Operations, including retained offline observations. Their audit history remains stored; the active Lapis AI and Terminal replacements remain visible.

The sole production hosted deployment retains these components while ordinary reads use only
synchronized server observations; repository defaults update from synchronized
coverage after initial account collection, without a browser GitHub transport.

## LM-UI-005 — Automation settings

**Requirement.** The application MUST expose organization automation defaults and repository Settings overrides backed by the same server policy.

### Acceptance details

- Shared Design Core controls expose inheritance, enabled/paused state, searchable package selection/exclusion and protected compatible auto-merge; the searchable repository overview links to each repository Settings tab.
- Saved and coordinator-applied revisions remain distinct; source setup, qualification, unknown coverage and save/conflict/permission failures are visible without claiming unqualified automation is ready.
- Settings and source-preparation attention deep links preserve repository navigation; loading, editing and navigating perform no GitHub writes, and policy is never stored in localStorage or private PWA asset caches.
- Fixture-only stories exercise the actual shell, global defaults and repository overrides across successful, pending, conflicting, denied and unavailable states.

## LM-UI-001 — Complete maintenance screen

Repository pickers replace the leading repository glyph with a checkbox glyph
when selected, preserving the same row geometry and selected option semantics;
they do not append a second tick. Repository-name links open the in-app repository
landing page through host navigation. Explicit GitHub and immutable resource
links retain their external targets. Publication lists begin just after the
timeline divider with a small gutter and no additional right inset. The sidebar
version label starts at the same left edge as the Maintenance subtitle.

**Requirement.** The dashboard MUST use public Design Core AppShell and controls for a responsive,
accessible action inbox with light and dark themes.

The selected light or dark theme is a versioned, non-sensitive local browser
preference. Startup restores only valid stored values before falling back to the
system preference, storage failures never block switching, and valid changes in
another tab synchronize without affecting credentials or cached GitHub data.

The counted session status control lives in a compact centred footer within the
main AppShell body rather than the toolbar. It retains retry, activity coverage,
live/fixture notices and its motion-aware status log while remaining outside the
scrolling view content.

The existing Operations view implements LM-OPS-001 with an attention-count navigation badge and fixture-only stories, showing open issues with natural GitHub links alongside current PR/main failure monitoring. Compatibility projects remain human decisions; navigation and reads perform no writes.

Operations labels its independently refreshed live GitHub state and coordinator
observation instead of presenting either as a universal current state. Generic
waiting copy is replaced with the most precise known condition, including
published-but-not-admitted releases and complete-coverage confirmation that no
open pull request exists. Every non-green row names the owner and next step;
safe contextual controls reuse existing refresh, navigation, approval and manual
workflow-dispatch surfaces, while unavailable evidence never invents an action.
When complete live coverage proves that no pull request and no current workflow
item exists, a coordinator hold MUST be labelled as blocked before PR creation
or automation inactive rather than as live held/pending work. Product, rollout
and exclusion policy stays visible without joining the live queue. A propagated
upstream action MUST target the attention item's owning repository, not the
downstream consumer, while channel and publisher-policy waits link their exact
policy source instead of suggesting an ineffective workflow rerun.

Expanded attention labels the next step, names the affected package/file and
links the immutable affected manifest and preparation policy when supplied by
validated report coordinates. Instructions from a source revision that cannot
be matched to current main explicitly require revalidation before code changes.

Automation decisions display the latest repository value in one compact row;
expansion reveals current evidence and at most one previous decision with its
status, time, source and identifiers, while search never resurrects superseded
rows and the section count reflects repositories rather than historical records.

Repository settings include monitoring-only defaults from LM-GH-003, retain consumer hold explanations, and distinguish unavailable discovery from an empty healthy repository list. Default, additional and excluded repositories use searchable multi-select Command Views in independent expandable sections within a responsive wider dialog; new explicit owner/repository entries remain validated and changes apply only when saved.

Rapid authenticated remounts retain their persistent cache through the host-owned connection handoff, preserving cached content rather than selecting a transient fallback.

IndexedDB is the silent primary persistent response cache. A bounded in-memory
cache is used only when IndexedDB is unavailable; the dashboard does not expose
optional remote-database configuration or warn during normal browser storage.

Workflow details surface protected-environment approvals when GitHub reports the
run as either `waiting` or `pending`, provided the exact pending deployment read
confirms the current user can review it.

Running work has its own Kanban lane; the live board and cached snapshots retain
the attention queue under LM-CACHE-001, including passing open PRs while omitting
resolved successful/cancelled workflows and preserving compact branch health.
Historical Activity loads on demand into a bounded session cache.

PR overview descriptions follow LM-PR-001's semantic full-width Markdown contract,
using public renderer layout options rather than centered note styling.

Transient repository/session errors, cached-resource refresh failures and command
outcomes use the public Design Core toast host, without inline duplicate banners.
An unresolvable resource reference is described as such; permission guidance is
reserved for an access-denied response.
Toasts are dismissible and pause their ten-second expiry on hover/focus; their
full details remain in the session status log. Repeated background failures are
deduplicated until recovery, command request IDs identify outcomes across panes,
and notification memory is bounded to four visible and 100 log records. Empty
states, loading indicators, contextual validation and eligibility reasons remain
attached to their controls; toast actions only retry reads or open details/links.
Toast action buttons use the shared secondary variant with a visible themed
background at rest and a distinct hover state.

Expanded sidebar branding retains its original logo/text alignment and centres
only a small bare short Git commit link directly below the Maintenance text,
with no padding or hover treatment and a smaller font; it opens the exact full build commit on GitHub, with the full SHA
available on hover. Collapsed navigation omits the label, and source archives
without commit metadata disclose dev without inventing a commit link.

Collapsed Operations navigation positions its count above the icon's right edge
with a contrasting border. Operations omits the Inbox summary strip and exposes
its search/repository/default-branch-state filters from a header icon. Only the
downstream attention section starts expanded; the others remain individually
expandable and the explicit fold/expand-all control still applies to every row.
Verified publications group by their validated public source repository, showing
all matching package versions and integrity receipts in a shared bordered list.
The GitHub-style header exposes a result count, searchable Command View filters and a two-button
compact/expanded row toggle. Expanded rows include secondary evidence; compact
rows retain identity, version, status and copy/open controls. Repository landing
page queues and releases compose this same list, header and row presentation.
Each value filter supports keyboard search, leading checkbox selection icons and
multiple selections without closing. Reset and sort controls remain available
when search finds no matches; closing clears the query while preserving choices.
Filters combine across fields, preserve density and remain clearable with zero
matches; hidden filters are cleared. Unknown ownership stays explicit and all
filtering, sorting and density changes use stored observations without reads or
writes. Fixture-only component and complete-screen stories are reviewed locally
before creating a PR for this change; visual baselines remain untouched.
The production host stores row density, active filters, sort order and shown
header filters in bounded, validated localStorage preferences scoped by table and
repository. Restoring or changing a view never restores credentials, row bodies
or commands. Invalid or unavailable storage falls back to a working session view;
automatic stories use injected in-memory preferences rather than browser storage.
Expanded publication rows show the npm publication date and exact-registry
observation time from optional validated report metadata, with exact timestamps
available through RelativeTime. Missing dates are explicitly unavailable; the
report timestamp never substitutes for a package's publication date.

The LM-OPS-001 read-only SDK view labels its timeline status as SDK-only and shows
deferred package coordinates, private/prerequisite holds and upstream waits in
the existing expandable details, using escaped text and public controls. The
controlled historical producer fixture is visibly separate from live Desktop
qualification; stories remain fixture-only and visual review stays pending.

Fixture-only Operations stories also exercise validated structured attention,
including its compact category, remediation copy and an exact derived retained-
branch link without introducing a fixture command or arbitrary report URL.

LM-OPS-001 normal-size status text MUST retain at least 4.5:1 contrast in light
and dark surfaces, including scoped SDK statuses, without changing functional
accessibility gates or visual baselines.

The Operations view excludes the retired AI queue under LM-GH-005 while retaining
all ordinary repository, issue, dependency/release and manual-action components.

Sidebar navigation is Operations, Inbox and Activity. Pull requests, workflows
and approvals share the Inbox and are chosen from its filter row. The item-kind
filter is multi-select, survives reload with the other board filters, and older
`#pull-request`, `#workflow` and `#approval` hashes open the Inbox with that
kind selected. Choosing a kind does not read or write.

A sidebar repository opens its own landing page. The page uses the pull-request
workspace layout. Overview shows that repository's activity, and pull requests
and workflows render as compact run lists from the current queue. Inbox summary
tiles, the filter disclosure and the cache note stay off this page. Releases use coordinator records. Open in Inbox applies
that repository as the existing Inbox filter. All repositories returns to the
unfiltered Inbox. The branch-status control still limits which repositories are
listed.

Hosted and direct-token deployments compose these same production components and
controllers; the hosted login offers GitHub sign-in through the existing login
card while Pages retains token entry and the rest of the screen stays identical.

### Acceptance details

- The production host composes live ports, GitHub outcome labels, settings, PWA controls, profile/avatar and disconnect; login startup is bounded and late activation preserves input; hash navigation retains PR/tab and board filters across reload/back; navigation exposes Operations, Inbox and Activity, with Pull requests, Workflows and Approvals as multi-select Inbox item-kind filters retained across reload and older view hashes, transparent sidebar/resize handle, expandable ellipsized repositories, one collapsed Command View picker, centered logo and collapsed-icon tooltips.
- Four summary tiles stay on one row and reflect active repository, branch-action, query, status, item-kind and view filters; mobile/desktop disclosure choices persist, a filter-icon toggle starts closed and retains filters with accent when open, summary bottom spacing is larger when closed, repository options have vertical spacing, the breadcrumb truncates before bounded status/time, and status opens a counted timeline with retry and motion-aware indicators.
- Attention prioritizes approval waits, current failures, reviews and blockers before drafts/running work; unavailable data never appears healthy; category chips and Activity counts retain their inset/contrast; long lanes use measured rendering; empty lanes start collapsed across views/filter changes, remain expandable and never inherit the approval anchor; icon-labelled column actions copy visible GitHub URLs in lane order with toast feedback while empty lanes disable them.
- Cached boards retain motion-aware refresh; normal startup uses IndexedDB silently and shows fallback only if persistence fails; selection opens cached inspector details and pending actions, including confirmed eligible `waiting` or `pending` environment approvals; tablet panes, phone navigation, title wrapping, footer insets, neutral focus/hover, collapsed sidebar check groups, square headers, fixed icon actions, horizontal descriptions and check links remain compact; empty checks start collapsed and never invent results.

## LM-UI-002 — Storybook review boundary

**Requirement.** Slice 1 MUST demonstrate the production screen and controller with isolated,
disposable in-memory ports, without real credentials or network effects.

### Acceptance details

- Scenarios cover populated, loading, refreshing, empty, disconnected, partial-access, rate-limit, stale-target and uncertain-result states, plus a fixture-only 130-card wide shell and standalone board for manual fullscreen scroll/hover diagnosis without GitHub, credentials or persistent caches.
- Fixtures cover dependencies, compatibility drafts, versioning, registry publication, failed builds, protected approvals and explicit repository holds; R1 previews repository-owned PR workspace with a compact title/status header, overview, inspector, actions, approval, activity and linked-check components with files linked to GitHub through complete-screen and standalone fixture stories, with a virtual workspace timeline under LM-FEED-001 and live integration awaiting separate review under LM-PR-001.
- Simulated connections, permissions and outcomes exercise real controls with one-click action activation and required-input forms, pending-review explanations and merge enabled only after refreshed eligibility.
- Read-only browser fixtures distinguish query-only GraphQL POSTs from explicitly activated mutations; type, controller, Storybook interaction/accessibility and static build checks pass before slice review; Slice 2 additionally exposes a manual local-development production-app story with login, cache and disconnect, excluded from static builds and automated runs, without token args or play functions.

## LM-UI-003 — Shared detail panels and component stories

**Requirement.** Every maintenance view MUST compose the reviewed production components,
including shared forge frames and grouped checks, without parallel private implementations.

### Acceptance details

- PR, workflow and deployment details use public RepositoryForgePanel for their border, disclosure, float/dock controls and theme-aware floating content, while PRs retain RepositoryPullRequest and its merge footer.
- Live checks compose public RepositoryChecks with status grouping, independently collapsible groups, summary ring, descriptions, revision/completeness information and explicit refresh; the isolated LM-PR-001 follow-up may use one local linked-check presentation across its preview views, composing public ForgePanel/Collapsible controls without dependency changes.
- PR merge controls remain visible but disabled until eligible, workflows associated with exactly one open PR at the same SHA use that PR target, standalone or ambiguous runs never invent merge authority, shared merge/auto-merge controls appear in PR and linked detail views without duplicate footer controls.
- Standalone stories render the production toolbar, inbox, inspector, checks, PR review, board/activity, filters, summary, navigation, profile, actions, required-input forms, repository picker/settings, token login, installation/update controls and offline reconnect shell, with wrappers owning only disposable controllers and simulated ports.

## LM-UI-004 — Repository branch-action badges and filtering

**Requirement.** Repository navigation MUST show an icon-only default-branch Actions summary and filter repositories and views by that independent status.

### Acceptance details

- Align theme-aware success/failure/pending/unknown icons at each repository row's right edge, preserving ellipsis and readable accessible status/branch descriptions; collapsed navigation retains one searchable repository picker with the same badges and multi-select branch-status filter.
- Badge state and accessible descriptions count only current-revision push workflows; scheduled, manual, chained, dynamic and pull-request runs remain available in workflow views without changing default-branch qualification.
- Apply branch-status selection to repository choices, board items, Operations and workspace activity independently of card statuses; empty matches stay empty, explicit repository selections persist, clear resets filters and hash navigation restores branch filters across PR views and reloads without writes.
- The Run workflow repository field uses a searchable Command View with keyboard selection and a selected tick; changing repository resets workflow/ref/input discovery and never dispatches, and pending execution disables selection.
