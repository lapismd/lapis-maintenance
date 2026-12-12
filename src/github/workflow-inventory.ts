import { defaultBranchRun, latestWorkflowRuns } from "./default-branch-runs";
import { branchActions } from "./branch-actions";
import {
  approvalWaiting,
  deploymentApprovalPossible,
} from "./workflow-authority";
import type { GithubPull, GithubRun } from "./models";
import {
  GithubError,
  type GithubTransport,
  type ReadOptions,
} from "./transport";
/** Query actionable revisions, not every historical branch in the repository. */
export async function readWorkflowInventory(
  client: GithubTransport,
  repository: string,
  defaultBranch: string,
  prs: GithubPull[],
  signal: AbortSignal,
  options: ReadOptions,
) {
  const heads = new Set(prs.map((pr) => pr.head.sha));
  const gaps: string[] = [];
  let defaultSha: string | undefined;
  try {
    const current = await client.read<{ sha: string }>(
      `/repos/${repository}/commits/${encodeURIComponent(defaultBranch)}`,
      signal,
      options,
    );
    defaultSha = current.sha;
    heads.add(current.sha);
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof GithubError && error.status === 401) throw error;
    gaps.push(
      `Default branch ${defaultBranch}: ${error instanceof Error ? error.message : "Revision unavailable."}`,
    );
  }
  const queries = [
    ...[...heads].map((sha) => ({
      query: `head_sha=${encodeURIComponent(sha)}`,
      matches: (run: GithubRun) => run.head_sha === sha,
    })),
    {
      query: "status=waiting",
      matches: deploymentApprovalPossible,
    },
    {
      query: "status=action_required",
      matches: approvalWaiting,
    },
  ];
  const historyQuery = `branch=${encodeURIComponent(defaultBranch)}&per_page=100`;
  const history = client
    .page<GithubRun>(
      `/repos/${repository}/actions/runs?${historyQuery}`,
      signal,
      options,
      "workflow_runs",
    )
    .then(
      (value) => ({ status: "fulfilled" as const, value }),
      (reason) => ({ status: "rejected" as const, reason }),
    );
  const results = await Promise.allSettled(
    queries.map(async (query) => {
      const runs = await client.pages<GithubRun>(
        `/repos/${repository}/actions/runs?${query.query}&per_page=100`,
        signal,
        options,
        "workflow_runs",
      );
      return runs.filter(query.matches);
    }),
  );
  signal.throwIfAborted();
  const runs = new Map<number, GithubRun>();
  results.forEach((result, index) => {
    if (result.status === "fulfilled")
      for (const run of result.value) runs.set(run.id, run);
    else {
      if (result.reason instanceof GithubError && result.reason.status === 401)
        throw result.reason;
      gaps.push(
        `Workflow coverage (${queries[index]!.query}): ${result.reason instanceof Error ? result.reason.message : "Unavailable."}`,
      );
    }
  });
  const recent = await history;
  signal.throwIfAborted();
  const postMerge = {
    complete: recent.status === "fulfilled" && !recent.value.next,
    reason:
      recent.status === "fulfilled" && recent.value.next
        ? "Monitoring the latest 100 default-branch runs; older results remain unverified."
        : recent.status === "rejected"
          ? "Default-branch workflow history unavailable."
          : undefined,
  };
  if (recent.status === "fulfilled") {
    for (const run of recent.value.items.filter((run) =>
      defaultBranchRun(run, defaultBranch),
    )) {
      const previous = runs.get(run.id);
      if (!previous || previous.run_attempt <= run.run_attempt)
        runs.set(run.id, run);
    }
  } else {
    if (recent.reason instanceof GithubError && recent.reason.status === 401)
      throw recent.reason;
    gaps.push(
      `Default-branch workflow history: ${recent.reason instanceof Error ? recent.reason.message : "Unavailable."}`,
    );
  }
  const mainResult =
    results[
      queries.findIndex(
        (query) =>
          query.query === `head_sha=${encodeURIComponent(defaultSha ?? "")}`,
      )
    ];
  return {
    runs: [...runs.values()],
    workflowResults: latestWorkflowRuns(
      [...runs.values()].filter((run) => defaultBranchRun(run, defaultBranch)),
    ).map((run) => ({
      workflowId: run.workflow_id,
      event: run.event!,
      runId: run.id,
      attempt: run.run_attempt,
    })),
    gaps,
    postMerge,
    actions: branchActions(
      defaultBranch,
      defaultSha,
      mainResult?.status === "fulfilled" ? mainResult.value : [],
      mainResult?.status === "fulfilled",
    ),
  };
}
