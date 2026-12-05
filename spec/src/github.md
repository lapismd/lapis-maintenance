# GitHub and token sessions

Hosted reads bound fetch, response parsing and pending synchronization to twenty seconds. Command response deadlines identify uncertain effects without retrying the write.

Optional recovery assessments MUST bind to a public node's exact unresolved
hold and a same-repository retained operation, source and originating run.
Unknown fields, invalid coordinates, unsupported modes and inconsistent
operation/run references reject the report before any recovery action appears.
Stale evidence cannot prepare a recovery preset. The coordinator remains the
authority for state CAS, source proof and branch ownership at execution time.

Coordinator coverage accepts legacy opaque id/reason pairs and bounded typed global or dependency-chain receipts. Scoped sources and every affected repository must exist in the validated public node set, with matching immutable source coordinates. Unrecognized scope, extra/private coordinates, invalid arrays or inconsistent revisions fail closed before display.

Optional publication and registry-observation timestamps are accepted only as
valid ISO instants within the report's clock bound. Legacy receipts remain
supported without invented dates. This metadata travels through the existing
background coordinator report collection and synchronized display transport.

Table presentation preferences persist separately from account credentials and
synced snapshots, scoped by table and repository. The session-owned preference
adapter validates and bounds stored fields, catches denied or full browser
storage, and never persists command targets or cached resource bodies.
Searchable table filters restore the same selected values and sort order after
remount; their transient Command View search query is never stored.

Deprecated Deno repositories remain excluded even when present in older source policy defaults or explicitly saved additions. Read selection is filtered by the same reviewed retirement set used by server discovery and presentation; active replacement repositories retain ordinary discovery and validation.

Hosted display adapters poll only same-origin synchronized resource results when
the server reports pending collection. Force/fresh flags never enable provider
reads in an HTTP display handler. Pending waits are bounded and abort with their
owning controller; explicit commands are never polled or replayed.

## LM-SESSION-001 — Remembered token login

**Requirement.** The host MUST own one token session, show login without a valid remembered token and render the authenticated GitHub identity and avatar.

Repository branch-action summaries reuse the default-branch head and paginated workflow inventory. Aggregate the latest push-event attempt per workflow only at that head and branch; scheduled, manual, chained, dynamic and pull-request runs remain operational evidence without poisoning current push qualification. Failed outranks pending, incomplete or absent results stay unknown, and unrelated PR/issue failures do not erase verified branch status. No badge-specific requests are introduced.

### Acceptance details

- Token entry uses a password control; remembering is explicit in the form, credentials stay in a dedicated device-local session record and never enter controller snapshots, Storybook args, URLs, logs or the IndexedDB response cache.
- Offline startup shows reconnect without reading a token or exposing account data; online restoration may use the saved verified identity to open the same token partition and display cached cards read-only while authentication runs; legacy token-only records authenticate once before saving this bootstrap identity; invalid tokens clear the session and return to login; transient errors offer retry without leaking prior-session data.
- Disconnect aborts pending work, disposes inventory/review/activity/dispatch controllers and drains owned transport/resource persistence before clearing and closing the token partition; it disposes the controller/cache, clears the remembered token and active cached data, and returns to login; identity-only metadata updates preserve other tabs while changing tokens switches the cache partition and persistent fallback storage remains visibly identified.
- The sidebar shows the authenticated user's name/avatar and session copy describes explicitly activated PR/CI/release actions with Pull requests/Contents/Actions/Deployments permissions and environment reviewer eligibility; fixtures supply synthetic identities/disposable ports, while the manual local-only live-session story reuses the production host without credential args.

## LM-GH-001 — Authenticated repository reads

**Requirement.** Slice 2 MUST use direct browser GitHub reads with one user-supplied token; only separately authorized commands may write.

Live cards and persisted snapshots are an attention queue under LM-CACHE-001; resolved workflow history is omitted while compact branch health and passing open PRs remain. PR/workflow inventory completeness is independent of optional-resource errors and controls retirement; partial coverage preserves unverified attention rows.

Detailed check-run and workflow-job reads preserve GitHub's optional start and
completion timestamps in the normalized check contract so LM-PR-001 can display
elapsed or final durations. Commit statuses without reliable execution bounds do
not synthesize timing. Inbox item-kind filters, repository landing hashes, and
retired view hashes are read-only presentation and do not read or write.

### Acceptance details

- Discover defaults from dependency-automation's allowlist and show repositories while activity loads; icon-only repository settings expose icon/checkbox rows for defaults, retain explicit additions/exclusions and holds, and keep one coverage row per repository.
- Batch bounded read-only GraphQL PR summaries with scoped REST fallback; read current-head checks/statuses/reviews, workflow attempts and environment waits, inspecting discovered `waiting` and `pending` runs for protected-environment approvals without a repository-wide pending query; prevent closed-PR missing-branch warnings, keep merge-queue runs on resolved default-branch SHAs, link omitted associations only to unique open heads, and identify coverage failures with contextual errors.
- Valid cached boards publish before allowlist discovery and remain visible while repository activity revalidates; manual and five-minute visible refresh retain bounded concurrency, pagination, conditional requests and rate-limit backoff; selected details and validation take queue priority over background inventory, scoped refreshes invalidate affected derived/entity data without scanning unrelated repositories, and the native browser fetch receiver/session boundaries remain intact, with independent cancellation for shared readers.
- Cached targets restore identity only and command preflights supply fresh authority; the live shell owns lazy timelines, dispatch and independent PR resources; explicitly activated actions use current identity and permission feedback; repository auto-merge settings and PR scheduling state reuse existing reads; navigation/filtering/refresh stay read-only, check/job links and optional provider timestamps retain their targets/evidence, workflow fallbacks open Actions, previews precede storage, fresh persistent resources avoid provider reads, inventory restore preserves presentation caches, and denial invalidates retained details.

## LM-GH-003 — Shared monitoring policy

**Requirement.** Repository discovery MUST combine the coordinator's monitoring-only repositories with dependency-update defaults without treating monitoring membership as write authority.

### Acceptance details

- Monitoring exclusions remove default entries, duplicate monitoring entries preserve existing consumer holds, and legacy configurations without monitoring remain supported.
- Explicit operator additions/exclusions retain their existing precedence; legitimate dot-prefixed repository names such as `lapismd/.github` are accepted, while path traversal and URL injection are rejected.
- Malformed monitoring policy produces an explicit discovery coverage gap; the coordinator and explicit valid additions remain inspectable without silently using partial defaults.

## LM-GH-004 — Coordinator evidence and open issues

**Requirement.** The authenticated read adapter MUST expose open GitHub issues and version 1 public coordinator reports without granting command authority.

Validate the complete immutable source report before producing a host-owned
latest-and-previous decision projection under LM-OPS-001; require parseable
decision observation times no later than the report's observation tolerance,
preserve the original report/source/policy identities, and retain the full audit
history only at its authoritative source rather than in raw browser response
caches under LM-CACHE-001.

Scoped SDK report data is optional and strictly validated before exposure under
LM-GH-004; unknown kinds, malformed/bounded source facts, digest or selected/deferred
identity drift make evidence explicitly unavailable without disabling manual
GitHub controls. Existing report-age, future-time and current-policy checks also
apply to scoped observations; displayed hashes are evidence coordinates rather
than client-side permission or grant verification.

Optional structured attention is likewise bounded and reject-by-default before
presentation. Categories, text and public repository/commit/branch/package/path
coordinates are validated without accepting arbitrary URLs or action descriptors;
the immutable holds, waits, qualification and ownership fields remain authority.

Publication receipts MAY include a validated public repository coordinate for
read-only grouping. Invalid coordinates reject the report; older receipts without
ownership remain readable and cannot trigger a browser-owned GitHub lookup.

### Acceptance details

- Read open issues with pagination, omit pull requests, preserve issue links and report denied/incomplete issue coverage explicitly.
- Lazily read `report.json` from coordinator branch `automation/dependency-wave-state` independently of cached inbox startup, resolving the branch before reading bytes at its immutable source commit.
- Unsupported, missing, malformed, older-than-24-hour, future-dated and policy-revision-mismatched reports remain explicit and never authorize writes.
- Expose only the versioned public report contract, keep private coverage opaque and preserve browser credentials within the existing session transport without forwarding them to coordinator Actions.

## LM-GH-005 — Retired AI queue

**Requirement.** Both Maintenance hosts MUST exclude AI queue presentation and inference services.

### Acceptance details

- Operations retains dependency/release evidence, open issues and explicit manual controls.
- No queue panel, private AutoCraft report read or background AI request starts during mounting, navigation or refresh.
- Historical source and verification records remain reference evidence, never an execution path.

## LM-SESSION-002 — Server-owned GitHub session

**Requirement.** The hosted session MUST authenticate the existing approved GitHub login and numeric identity and retain repository authorization only on the server.

### Acceptance details

- GitHub OAuth uses state, PKCE and repository consent; encrypted tokens remain in a server session with Secure HttpOnly cookies, finite expiry, same-origin CSRF-protected writes and explicit logout.
- Verified identity partitions credential-free caches; failed authorization or logout clears the active browser partition and prevents stale requests from restoring it.
- The direct-token Pages host remains supported without credential forwarding to the hosted service.
