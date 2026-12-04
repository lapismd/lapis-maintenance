import type {
  CoordinatorEvidence,
  WaveNode,
  WaveReport,
} from "./operator-types";
import type { DispatchPreset } from "./dispatch/types";
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const hex = (v: unknown, length: number) =>
  typeof v === "string" && new RegExp(`^[a-f0-9]{${length}}$`).test(v);
const modes = ["retry-empty", "reconcile-partial", "blocked", "unavailable"];
const conclusions = [
  "success",
  "failure",
  "cancelled",
  "timed_out",
  "skipped",
  "action_required",
  "neutral",
  "stale",
  "startup_failure",
];
const failures = [
  "app-access",
  "app-credentials",
  "coordinator-audit",
  "source-revalidation",
  "dependency-update",
];
/** Advisory report validation, never GitHub command authority. */
export function validRecovery(node: unknown, operations: unknown[]): boolean {
  if (!object(node)) return false;
  if (node.recovery === undefined) return true;
  const r = node.recovery;
  if (
    !object(r) ||
    Object.keys(r).some(
      (k) =>
        ![
          "operationId",
          "sourceSha",
          "runId",
          "runConclusion",
          "failureKind",
          "mode",
          "reason",
        ].includes(k),
    ) ||
    !hex(r.operationId, 64) ||
    !hex(r.sourceSha, 40) ||
    !modes.includes(String(r.mode)) ||
    typeof r.reason !== "string" ||
    !r.reason.length ||
    r.reason.length > 1000 ||
    /[\x00-\x1f\x7f]/.test(r.reason) ||
    (r.runId !== undefined &&
      (typeof r.runId !== "string" || !/^\d{1,20}$/.test(r.runId))) ||
    (r.runConclusion !== undefined &&
      (!r.runId || !conclusions.includes(String(r.runConclusion)))) ||
    (r.failureKind !== undefined &&
      (r.runConclusion !== "failure" ||
        !failures.includes(String(r.failureKind)))) ||
    !Array.isArray(node.holds) ||
    !node.holds.includes(
      `previous admission ${r.operationId} has no observed PR; reconcile operation before retry`,
    )
  )
    return false;
  const operation = operations.find((o) => object(o) && o.id === r.operationId);
  return (
    object(operation) &&
    operation.repository === node.repository &&
    operation.sourceSha === r.sourceSha &&
    operation.runId === r.runId &&
    (!["retry-empty", "reconcile-partial"].includes(String(r.mode)) ||
      typeof r.runId === "string")
  );
}
export function recoveryPreset(
  evidence: CoordinatorEvidence | null | undefined,
  node: WaveNode,
): DispatchPreset | null {
  const r = node.recovery;
  if (
    evidence?.state !== "current" ||
    !hex(evidence.sourceRevision, 40) ||
    !r ||
    !["retry-empty", "reconcile-partial"].includes(r.mode) ||
    !evidence.report?.nodes.some(
      (n) =>
        n.repository === node.repository &&
        n.sourceSha === node.sourceSha &&
        n.recovery?.operationId === r.operationId,
    ) ||
    !validRecovery(node, evidence.report.operations)
  )
    return null;
  return {
    path: ".github/workflows/reconcile.yml",
    ref: "refs/heads/main",
    values: {
      "recover-operation": r.mode === "retry-empty" ? r.operationId : "",
      "reconcile-operation":
        r.mode === "reconcile-partial" ? r.operationId : "",
      "expected-state-revision": evidence.sourceRevision!,
      "recover-source-revision": r.mode === "retry-empty" ? node.sourceSha : "",
    },
  };
}
/** Preserve only explicitly referenced operations beyond latest/previous. */
export function recoveryOperations(report: WaveReport) {
  const ids = new Set(
    report.nodes
      .filter((n) => validRecovery(n, report.operations))
      .map((n) => n.recovery?.operationId),
  );
  return report.operations.filter((o) => ids.has(o.id));
}
