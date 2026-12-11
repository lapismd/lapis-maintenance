import type { MaintenanceDetail } from "../maintenance/types";
import type { ReviewResources } from "../maintenance/review/types";
import { overviewOf, approvalOf } from "./review-mapping";

/** Project already-collected account observations; never consult a provider. */
export function snapshotReview(
  detail: MaintenanceDetail,
  details: MaintenanceDetail[] = [],
): Partial<ReviewResources> {
  const overview = overviewOf(detail);
  if (detail.pullRequest) overview.linkedPull = overviewOf(detail.pullRequest);
  const related = details.filter(
    (row) =>
      row.item.id === detail.item.id ||
      (row.pullRequest?.item.id === detail.item.id &&
        row.item.target.sha === detail.item.target.sha),
  );
  const approvals = [detail, ...related]
    .map(approvalOf)
    .filter((row) => row !== undefined);
  return {
    overview,
    checks: detail.checks.map((check, index) => ({
      ...check,
      id: check.id ?? String(index),
      workflow: check.workflow ?? detail.workflow ?? "Checks",
      description: check.description ?? "",
      sha: detail.item.target.sha,
    })),
    approvals: [...new Map(approvals.map((row) => [row.id, row])).values()],
  };
}
