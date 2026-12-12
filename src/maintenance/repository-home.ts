import { isPostMergeFailure } from "./post-merge";
import type { CoordinatorEvidence, WaveReport } from "./operator-types";
import type {
  MaintenanceItem,
  MaintenanceSnapshot,
  OpenIssue,
  RepositoryCoverage,
} from "./types";
export interface RepositoryRelease {
  name: string;
  status: string;
  version?: string;
  baseline: string;
}
export interface RepositoryHome {
  repository: string;
  owner: string;
  name: string;
  coverage?: RepositoryCoverage;
  pullRequests: MaintenanceItem[];
  workflows: MaintenanceItem[];
  postMergeFailures: MaintenanceItem[];
  approvals: MaintenanceItem[];
  issues: OpenIssue[];
  releases: RepositoryRelease[];
}
export function repositoryHome(
  snapshot: MaintenanceSnapshot | null,
  evidence: CoordinatorEvidence | null | undefined,
  repository: string,
): RepositoryHome {
  const [owner = repository, name = repository] = repository.split("/");
  const items = (snapshot?.items ?? []).filter(
    (item) => item.repository === repository,
  );
  return {
    repository,
    owner,
    name,
    coverage: snapshot?.repositories.find(
      (row) => row.repository === repository,
    ),
    pullRequests: items.filter((item) => item.kind === "pull-request"),
    postMergeFailures: items.filter(isPostMergeFailure),
    workflows: items.filter((item) => item.kind === "workflow"),
    approvals: items.filter((item) => item.kind === "approval"),
    issues:
      snapshot?.issues?.filter((issue) => issue.repository === repository) ??
      [],
    releases: releasesFor(evidence?.report, repository),
  };
}
function releasesFor(
  report: WaveReport | undefined,
  repository: string,
): RepositoryRelease[] {
  return (report?.releases ?? [])
    .filter((release) => release.repository === repository)
    .map((release) => ({
      name: release.name,
      status: release.status,
      version: release.version,
      baseline: release.baseline,
    }));
}
