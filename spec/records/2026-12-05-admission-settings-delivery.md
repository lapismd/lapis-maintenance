# Admission settings delivery evidence

## Deployed application

Maintenance PR43, PR44 and PR45 delivered database-backed organization defaults,
repository overrides and the coordinator bridge. Production source is
`3d32765e67a5c42a42ac83b676110c3dc781c99f`; main CI `47550372475` passed,
including the immutable server image:
`sha256:93b5f02f1ef4dfda89e242238c973f5993089652a671dd55a2c6c2e81c3c088f`.
Coolify deployment `rtzrzsvkc2fic2akk0hyt8ji` finished. Ready and fresh health
checks pass. Real PWA update acceptance preserved the session and route.

Live settings acceptance saved a Notes override with inheritance and auto-merge
off at revision 1, reloaded it, restored inheritance at revision 2 and reloaded
again. The actual app dispatch form accepted reconciliation. Trusted coordinator
run `47551816301` succeeded and applied revision 2 with digest
`3be1e2faac93a2a74d85c69133d0ab934fba50df3b84ba47a0048db693214dfa`.
That run retained the independent coordinator audit hold; application of operator
intent did not grant blocked writers authority.

GitHub immutable subject authorization and documented 600-second nbf backdating
are covered by exact regressions. Signature, audience, exact workflow/main ref,
expiry and issued-lifetime checks remain required. Database tests cover policy
migration, audit, revision conflicts and SQLite backup/restore. Production policy
snapshot `mirror-maintenance-admission-2026-12-05-r2.sqlite.age` was uploaded
immutably with both recovery recipients, read back, independently downloaded and
decrypted. The 34,062,746-byte encrypted object has SHA256
`79b1fe455ef90cbfbec23e06c9b42236b58700dc04b0f77fb6d9510476ccf772`.
Independent restore verified quick_check=ok, revision 2, the same policy digest
and both audit rows. Disposable plaintext and temporary SSH keys were removed;
the existing daily snapshot was not overwritten.

## Owning source delivery

| Repository                 | Source delivery                                                                               | Acceptance                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Notes                      | PR230, all 20 external first-party packages across seven importers                            | Main 47548731507 passed                                                                |
| Tasks                      | PR49, all ten external root packages                                                          | PR checks passed; main publishing workflow remains pending                             |
| Docs                       | PR28, all ten external root packages, after security PR29                                     | PR 47553490067 passed; main awaits npm-production review                               |
| Notebook                   | PR70, all ten packages and root/Input importers, after lock repair PR71                       | PR 47553703141 passed; main publishing workflow remains pending                        |
| Plugins                    | PR191, complete coverage across 17 importers                                                  | PR checks passed; real candidate192 preparation exposed third-party peer-context churn |
| Native Terminal            | PR32, Core and validator coverage with immutable source-base reads                            | PR checks passed; candidate33 exposed missing native override rule                     |
| Standalone Terminal plugin | PR7 tooling, PR8 full source admission and PR9 read-only version-runtime qualification merged | PR checks passed; source admission main 47555801772 passed                             |

Notes' pre-existing quarantined Storybook interaction lane is not reported as a
passing lane. Listed source PR checks passed before their exact-head merge; completion
notification runs are not evidence that a protected publication workflow finished. Normal publication and runtime acceptance remain independent of source
admission.

## Remaining gates

Coordinator PR122–125 merged source coverage, exact-pin preparation/admission,
compatible per-package cohorts and the compatible minimatch repair. The remaining
Bunyan optional rotation chain held new writes. PR126 merged the removal of that unsupported
optional feature through normal pnpm installation policy. The complete diagnostic
audit has zero findings; final PR run 47555459826 passed all 780 source/runtime
tests and canonical checks. Exact checked head was
`15dba5e15a79aecedb5dc31ef231858c250e98a1`. Main source is
`1a3068db414bd3d49ccd3a65d6438d5b04bb17c3`; main verification and fresh trusted
reconciliation run 47555881135 were started after merge. No advisory exception, suppression or incompatible glob
major override is introduced. Fresh run 47555881135 revalidated revision 2, recorded an allowed zero-finding
advisory preflight and published wave-state successfully. Agent UI52 and jj-store144
prepared real compatible PRs. Plugins192 and native Terminal33 failed their source
preparation guards; their failures remain visible and prevent qualification.
Candidate checks and main/publication completion remain separate operational evidence.

Community stays monitored: its committed lock uses a checkout-local Core archive,
its validator is still the older release, and its current PR workflow builds only
the book. Registry/source migration, Node-only tooling and functional candidate
CI need qualification before it can write. Desktop stays monitored while its
private AI SDK/source projection boundary is independently qualified. Neither is
a Deno exclusion or an operator policy disablement.

The user requested hosted checks first: coherent slices are pushed promptly;
local execution is limited to reproducing or diagnosing observed issues. Visual
baselines remain unchanged.
