import { defaultBranchRun, latestWorkflowRuns } from "./default-branch-runs";
import type {
  MaintenanceDetail,
  RepositoryCoverage,
  OpenIssue,
} from "../maintenance/types";
import { requiresAttention } from "../maintenance/attention";
import type {
  RepositoryDefault,
  GithubRepository,
  GithubPull,
  GithubRun,
} from "./models";
import {
  GithubError,
  type GithubTransport,
  type ReadOptions,
} from "./transport";
import { readOpenIssues } from "./issue-reads";
import { readPullSummaries } from "./pull-summaries";
import { readWorkflow } from "./workflow-reads";
import { associateRun } from "./run-association";
import { readWorkflowInventory } from "./workflow-inventory";
import { loadWorkflowJobs } from "./job-reads";
export async function readRepository(
  client: GithubTransport,
  entry: RepositoryDefault,
  signal: AbortSignal,
  options: ReadOptions,
  now: () => number,
  actor?: string,
): Promise<{
  issues: OpenIssue[];
  details: MaintenanceDetail[];
  coverage: RepositoryCoverage;
}> {
  const repository = entry.repository,
    root = `/repos/${repository}`;
  const metadata = await client.read<GithubRepository>(root, signal, options);
  const access = actor ? { login: actor, repository: metadata } : undefined;
  const pulls = await client
    .pages<GithubPull>(`${root}/pulls?state=open&per_page=100`, signal, options)
    .then(
      (value) => ({ status: "fulfilled" as const, value }),
      (reason) => ({ status: "rejected" as const, reason }),
    );
  signal.throwIfAborted();
  const gaps: string[] = [],
    details: MaintenanceDetail[] = [];
  const prs = pulls.status === "fulfilled" ? pulls.value : [];
  if (pulls.status === "rejected") {
    if (pulls.reason instanceof GithubError && pulls.reason.status === 401)
      throw pulls.reason;
    gaps.push("Pull requests unavailable.");
  }
  const issueRead = readOpenIssues(client, repository, signal, options).then(
    (value) => ({ status: "fulfilled" as const, value }),
    (reason) => ({ status: "rejected" as const, reason }),
  );
  const summaries = readPullSummaries(
    client,
    repository,
    prs,
    signal,
    options,
    entry.holdReason,
    access,
  );
  const inventory = readWorkflowInventory(
    client,
    repository,
    metadata.default_branch,
    prs,
    signal,
    options,
  ).then(
    (value) => ({ status: "fulfilled" as const, value }),
    (reason) => ({ status: "rejected" as const, reason }),
  );
  const pullResults = await summaries;
  for (const result of pullResults) {
    if (result.status === "fulfilled") {
      details.push(result.value);
      gaps.push(...(result.value.coverage ?? []));
    } else {
      if (result.reason instanceof GithubError && result.reason.status === 401)
        throw result.reason;
      gaps.push(
        "A pull request's current checks or reviews could not be read.",
      );
    }
  }
  const runs = await inventory;
  let workflowsComplete = false;
  if (runs.status === "fulfilled") {
    gaps.push(...runs.value.gaps);
    const latest = latestWorkflowRuns(runs.value.runs);
    const runResults = await Promise.allSettled(
      latest.map(async (observedRun) => {
        const postMerge = defaultBranchRun(
          observedRun,
          metadata.default_branch,
        );
        const run = postMerge
          ? { ...observedRun, pull_requests: [] }
          : associateRun(observedRun, prs);
        if (!run) return [];
        const associated = run.pull_requests
          .map((value) => prs.find((pr) => pr.number === value.number))
          .filter((value) => value !== undefined);
        if (run.pull_requests.length) {
          if (!associated.some((pr) => pr.head.sha === run.head_sha)) return [];
        } else if (
          !postMerge &&
          run.status !== "waiting" &&
          run.head_sha !== runs.value.actions.sha
        ) {
          const current = await client.read<{ sha: string }>(
            `${root}/commits/${encodeURIComponent(run.head_branch || metadata.default_branch)}`,
            signal,
            options,
          );
          if (current.sha !== run.head_sha) return [];
        }
        const runDetails = await readWorkflow(
          client,
          repository,
          run,
          signal,
          options,
          access,
        );
        if (postMerge)
          for (const detail of runDetails)
            detail.item.postMerge = {
              branch: metadata.default_branch,
              workflowId: run.workflow_id,
              workflow: run.name,
              event: run.event!,
            };
        if (runDetails.some((detail) => requiresAttention(detail.item)))
          await loadWorkflowJobs(
            client,
            runDetails,
            repository,
            run,
            signal,
            run.status === "completed"
              ? {
                  ...options,
                  force: false,
                  ttl: 86_400_000,
                  onObservation: undefined,
                }
              : options,
          );
        if (
          run.pull_requests.length === 1 &&
          associated.length === 1 &&
          associated[0]!.head.sha === run.head_sha
        ) {
          const linked = details.find(
            (detail) =>
              detail.item.id === `pr:${repository}:${associated[0]!.number}`,
          );
          for (const detail of runDetails) detail.pullRequest = linked;
        }
        return runDetails;
      }),
    );
    workflowsComplete =
      !runs.value.gaps.length &&
      runResults.every(
        (result) =>
          result.status === "fulfilled" &&
          result.value.every((detail) => !detail.coverage?.length),
      );
    for (const [index, result] of runResults.entries()) {
      if (result.status === "fulfilled") {
        details.push(...result.value);
        gaps.push(...result.value.flatMap((detail) => detail.coverage ?? []));
      } else {
        if (
          result.reason instanceof GithubError &&
          result.reason.status === 401
        )
          throw result.reason;
        const run = latest[index]!;
        gaps.push(
          `Workflow ${run.name} #${run.id}, branch ${run.head_branch ?? metadata.default_branch}: ${result.reason instanceof Error ? result.reason.message : "Could not verify this run."}`,
        );
      }
    }
  } else {
    if (runs.reason instanceof GithubError && runs.reason.status === 401)
      throw runs.reason;
    gaps.push("Workflow coverage unavailable.");
  }
  const issues = await issueRead;
  if (issues.status === "rejected") {
    if (issues.reason instanceof GithubError && issues.reason.status === 401)
      throw issues.reason;
    gaps.push("Open issue coverage unavailable.");
  }
  signal.throwIfAborted();
  return {
    issues: issues.status === "fulfilled" ? issues.value : [],
    details: details.filter((detail) => requiresAttention(detail.item)),
    coverage: {
      repository,
      inventory: {
        pullRequests:
          pulls.status === "fulfilled" &&
          pullResults.every((result) => result.status === "fulfilled"),
        workflows: workflowsComplete,
      },
      postMerge:
        runs.status === "fulfilled"
          ? runs.value.postMerge
          : {
              complete: false,
              reason: "Default-branch workflow history unavailable.",
            },
      workflowResults:
        runs.status === "fulfilled" ? runs.value.workflowResults : [],
      actions:
        runs.status === "fulfilled"
          ? runs.value.actions
          : {
              branch: metadata.default_branch,
              state: "unknown" as const,
              workflows: 0,
              reason: "Workflow coverage unavailable.",
            },
      available: !gaps.length,
      reason: [...new Set(gaps)].join(" ") || undefined,
      holdReason: entry.holdReason,
    },
  };
}
