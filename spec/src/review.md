# Maintenance review follow-up

Merge and auto-merge enable controls require complete passing checks for the current PR revision in addition to permission and lifecycle eligibility. Pending, failed, cancelled, unknown, empty, stale, loading and failed-refresh evidence disables activation with an accessible reason. The same policy runs in fresh provider command preflight. Disabling auto-merge does not require passing checks.

Opening an inbox card shows its synchronized checks and approvals immediately, including on first selection. Background collection prepares visible cards without interaction, and refresh failures retain the last matching result with stale authority disabled.

Each complete hosted snapshot reconciles selected overview, checks and approvals
even when the previous checks were terminal or awaiting approval. Removed targets
and HTTP 410 responses close the workspace and inspector selection, allowing the
URL to return to the filtered board without a failure toast. Successful commands
adopt the prepared snapshot before considering an additional resource refresh;
their original accepted/completed receipt is never replaced by a display error.

Opening Automation settings closes the PR workspace and inspector selection. Repository Settings uses the same host-owned policy controller, preserving explicit refresh and command authority outside the review presentation.

## LM-PR-001 — Local Storybook review workspace

**Requirement.** R1 MUST demonstrate the proposed PR, checks, activity and approval UI with repository-owned production components/controllers and disposable in-memory ports before live integration.

The shared repository navigation and Run workflow picker follow LM-UI-004; the main PR shell preserves branch-status filters when returning to its board.

Repository-name links throughout Operations use the same host-owned landing-page
navigation as sidebar selection. The review host closes any selected PR workspace
and inspector before displaying the chosen repository. Plain, modified and
new-tab link activation retain the canonical repository hash route; immutable
commit, branch, manifest and GitHub resource links remain external.

PR descriptions render through public full-width Markdown content, without Mira's
centered note column. Headings, links, lists, tables and code retain semantic
formatting, comment markers stay hidden, safe HTML policy keeps active content
inert, and a Design Core horizontal ScrollArea contains wide content without page
overflow in light, dark and narrow layouts.

Cached-resource failures and completed/accepted/rejected/uncertain command
outcomes follow LM-UI-001 toast policy, retaining cached content and recovery
controls rather than inserting banners into the review layout. Optional toast
links capture the completed command's original target URL.

Initial read failures also retain a visible resource-specific explanation and
Retry control. The compact inspector approval footer uses a short text status,
never a skeleton. Hosted reads, including pending synchronization and response
bodies, settle within twenty seconds; periodic refresh never interrupts a
resource that is still loading. Command timeouts report an uncertain outcome
and never replay the command.

Inspector review actions use one compact row inside an internally padded footer
container without an inline description; Comment has a short visible label, constrained labels
truncate, and unavailable action reasons remain in accessible descriptions and
hover titles.

Merge footers in the overview, Checks tab and inspector contain controls without
an inline policy paragraph. Unavailable merge actions retain their reasons as
button titles and accessible descriptions, preserving eligibility and preflight.

PR header actions remain on one row at every width, using icons with accessible
names and hover titles when labels no longer fit. Rendered PR Markdown retains
bottom padding before its contextual note through the renderer's public token.

PR lifecycle labels in the inspector and page header use the same rounded chip
with a state icon and distinct theme colours: neutral Draft, success Open,
primary Merged and destructive Closed. Text and icons identify the state without
relying on colour; a closed or merged state takes precedence over a draft flag.

Running checks use a motion-aware spinner in their panel, state group and row.
When GitHub supplies reliable start/completion timestamps, running checks show
an updating elapsed duration and completed checks show their fixed duration;
missing, invalid or reversed timestamps render no invented timing.

### Acceptance details

- The AppShell/board/inspector provides navigation into Overview, Checks and Activity tabs with Files linked to GitHub; circular Back retains filters/selection, including Inbox item-kind filters, repository breadcrumbs return to the previous board, and sidebar repository selection opens that repository's landing page, Open PR view has an expand icon, compact headings put the PR number beside its title and status in the toolbar, and breadcrumb hover targets retain padding.
- Shared local components provide grouped linked checks with collapsed sidebar groups, shared borders, stateful chevrons, motion-aware running indicators and provider-backed elapsed/final durations, merge controls, Community-style avatar activity under LM-FEED-001 and distinct fork-workflow/environment reviews with explicit activation and eligibility/wait/denied/error/accepted/stale/uncertain states; dialogs retain target content while closing, inspector footers have separators, description/metadata/approval bodies follow the theme, details headers match description headers with right-aligned GitHub/count controls and neutral hover/focus states, approval counts use accent backgrounds, and tabs have visible bordered hover states.
- One split merge control has non-wrapping method options and submits only on explicit activation; shared PR/inspector controls enable or disable auto-merge with current status and method; merge availability uses an open non-draft PR, merge permission and complete passing current-revision checks independently of approval counts or review permission, commands can report repository-rule rejection without closing the PR or replaying, PR approval still requires checks, and action controls have suitable icons with accessible labels.
- Hosts construct/dispose controllers and fixture ports with independent resources, stale-response guards and retained refresh content; shell/component stories cover keyboard/accessibility, focused controller tests, checks, static builds and cold populated browser review without credentials, network, persistence, real writes or live adapter changes, with visual review retained and live integration authorized under R2–R4.

## LM-ACT-002 — Precise workflow and environment action authority

**Requirement.** Authorized R2 MUST distinguish fork workflow approval and environment review using fresh GitHub authority and identified targets.

### Acceptance details

- PR-run approval accepts verified public same-repository automation and fork PRs, checking status/conclusion, current PR/head/branch, base repository and run attempt; environment approve/reject discovers protected runs reported as either `waiting` or `pending`, then revalidates the pending environment and GitHub actor eligibility without requiring the actor to have repository push permission.
- Each disabled action explains its actual blocker, unrelated resource failures do not remove valid authority, and GitHub rejection details distinguish Actions and Deployments permissions without replaying uncertain writes.
- Workflow/job/check titles and results link to actual targets, retaining explicit action activation and card-to-inspector navigation; manual workflow dispatch follows LM-REL-001.

## LM-GH-002 — Independently refreshed efficient resources

**Requirement.** Authorized R3 MUST reduce redundant GitHub reads while preserving cache isolation, coverage and current-target command validation.

### Acceptance details

- Lightweight PR summaries use bounded read-only GraphQL batches, scoped partial-error/fallback handling and the shared limiter; complete optional resources load independently and preserve useful cached content.
- Intent prefetch is delayed, bounded and shares reads without cancellation coupling; persistence and invalidation reject stale writes, while one authoritative action-specific preflight remains immediately before commands.
- Independent resource caches retain matching stale data during refresh, provide bounded synchronous warm previews, fence writes by resource/repository epoch and serialize persistence; denied/disposed reads clear or reject data and intent-prefetch shares provider work without cancellation coupling.
- Controlled acceptance proves fresh reopening uses zero GitHub requests and a 20-PR cold inventory uses at least 50% fewer requests, alongside rate-limit, revision, session and disposal coverage.

## LM-PR-002 — Live PR workspace resources

**Requirement.** Authorized R4 MUST connect the reviewed workspace to independently cached GitHub activity while keeping file browsing and diffs on GitHub.

The production review shell exposes the shared Operations view and its explicit one-click batch activations under LM-OPS-001; existing individual controls remain available independently of coordinator evidence.
It supplies host-owned refresh, navigation and manual-workflow discovery to
Operations without allowing coordinator report content to create command
authority.

Hosted adapters supply the same independent review resources and command contracts with shared host-owned controllers, prefetch and disposal.

### Acceptance details

- Session-owned live adapters cache overview, current-head checks, pending approvals and paginated activity independently, showing warm previews synchronously and retaining stale content while revalidating; changed heads clear mismatched checks and optional failures do not remove unrelated capabilities.
- Read activity with pagination and load it lazily; changed files open through a normal GitHub link without local file reads, patch storage or an embedded viewer.
- Live feedback identifies GitHub effects while fixtures retain Preview labels; the production shell retains settings, PWA controls, theme/profile and disconnect; hash navigation identifies the PR and tab, Back restores the board, and token-partitioned cache/offline boundaries remain intact; inline review drafts/comments and bulk PR reviews stay deferred while limited individually validated batches follow LM-ACT-003.
