import { operatorFixture } from "./fixtures";
import type {
  DispatchWorkflow,
  DispatchRef,
} from "../../src/maintenance/dispatch/types";
export const recoveryId = "e".repeat(64);
export const stateRevision = "f".repeat(40);
export function recoveryFixture(
  mode: "blocked" | "retry-empty" | "reconcile-partial",
  stale = false,
  appFailure = false,
) {
  const snapshot = operatorFixture(),
    evidence = snapshot.coordinator!,
    report = evidence.report!,
    node = report.nodes[0]!,
    operation = report.operations[0]!;
  report.coverage = [];
  report.releases = [];
  report.nodes = [node];
  snapshot.items = [];
  snapshot.issues = [];
  evidence.sourceRevision = stateRevision;
  evidence.state = stale ? "stale" : "current";
  Object.assign(operation, {
    id: recoveryId,
    runId: "123",
    status: "uncertain",
    sourceSha: "d".repeat(40),
  });
  Object.assign(node, {
    status: "uncertain",
    waits: [],
    holds: [
      `previous admission ${recoveryId} has no observed PR; reconcile operation before retry`,
    ],
    recovery: {
      operationId: recoveryId,
      sourceSha: operation.sourceSha,
      runId: "123",
      mode,
      ...(mode === "blocked" ? {} : { runConclusion: "failure" }),
      ...(appFailure
        ? { runConclusion: "failure", failureKind: "app-access" }
        : {}),
      reason:
        mode === "blocked"
          ? "Two retained dependency branches need review before recovery. Existing commits must be preserved."
          : "The completed attempt has proven empty branch/PR state and a qualified source. The workflow will revalidate all recovery guards.",
    },
    attention: [
      {
        code: "operation-reconciliation",
        category: "branch-reconciliation",
        summary: "Dependency operation requires reconciliation",
        detail: "An admitted attempt has no recorded PR outcome.",
        remediation: "Review the recovery assessment and original run.",
        repository: node.repository,
      },
    ],
  });
  return snapshot;
}
export const recoveryWorkflow: DispatchWorkflow = {
  id: 12,
  name: "Reconcile first-party npm dependencies",
  path: ".github/workflows/reconcile.yml",
  url: "https://github.com/lapismd/dependency-automation/actions/workflows/reconcile.yml",
  inputs: [
    "recover-operation",
    "reconcile-operation",
    "expected-state-revision",
    "recover-source-revision",
  ].map((name) => ({
    name,
    description: name,
    type: "string",
    required: false,
  })),
};
export const recoveryRef: DispatchRef = {
  name: "main",
  kind: "branch",
  sha: "a".repeat(40),
  ref: "refs/heads/main",
};
