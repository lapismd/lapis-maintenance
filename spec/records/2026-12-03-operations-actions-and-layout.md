# Operations actions and compact layout

LM-OPS-001 and LM-GH-004 show explicit next steps with exact affected-file and
preparation-policy links. Unmatched source revisions require revalidation.
Coordinator diagnostics remain presentation evidence and grant no write authority.

Repository settings use independent expandable multi-select Command Views, with
validated explicit entries and save/cancel boundaries in a wider responsive
Dialog. Operations keeps attention open and other sections collapsed initially;
its header icon reveals search/repository/branch-state filters without Inbox
summary cards. Publications group by verified repository into version/integrity
tables; legacy/unassigned ownership stays explicit. The version link is smaller
and bare on hover, and compact navigation badges have a separating border.

Regression evidence: the initial preparation test failed once, then all three
source-freshness browser cases passed. The new layout test passed. Existing
browser tests recorded four old-contract failures (three collapsed-section
interactions and the removed hover treatment); the exact two files then passed
11/11, followed by the full 48/48 browser suite. Storybook initially recorded
five old-contract interaction failures; affected scenarios were updated to open
the section under test, retaining all geometry, functional and a11y assertions.
The complete cold Storybook suite then passed 232/232. No screenshot baselines
were created or changed.

Local check passed with zero errors/warnings; unit/native sync tests, both app
builds, static Storybook, both PWA bases and specification checks were run.
Hosted exact-head CI, image smoke and live acceptance remain delivery gates.
