import type { GithubRun } from "./models";
/** PR and merge-group attempts are pre-merge evidence, even on a default SHA. */
export const defaultBranchRun = (run: GithubRun, branch: string) =>
  run.head_branch === branch &&
  [
    "push",
    "workflow_run",
    "workflow_dispatch",
    "repository_dispatch",
    "schedule",
  ].includes(run.event ?? "");
export const workflowKey = (run: GithubRun) =>
  `${run.workflow_id}:${run.head_branch}:${run.event ?? "unknown"}`;
export function latestWorkflowRuns(runs: GithubRun[]) {
  const latest = new Map<string, GithubRun>();
  for (const run of runs.toSorted(
    (a, b) => b.id - a.id || b.run_attempt - a.run_attempt,
  ))
    if (!latest.has(workflowKey(run))) latest.set(workflowKey(run), run);
  return [...latest.values()];
}
