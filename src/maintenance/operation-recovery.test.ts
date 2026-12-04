import { expect, it } from "vitest";
import { recoveryPreset, validRecovery } from "./operation-recovery";
import { compactCoordinatorEvidence } from "./operation-decisions";
import { operatorFixture } from "../../catalog/operations/fixtures";
import { parseCoordinatorReport } from "../github/coordinator-report";

function fixture() {
  const evidence = operatorFixture().coordinator!;
  evidence.sourceRevision = "d".repeat(40);
  const report = evidence.report!,
    node = report.nodes[0]!,
    operation = report.operations[0]!;
  operation.runId = "123";
  node.holds = [
    `previous admission ${operation.id} has no observed PR; reconcile operation before retry`,
  ];
  node.recovery = {
    operationId: operation.id,
    sourceSha: operation.sourceSha,
    runId: "123",
    mode: "retry-empty",
    reason: "Proven empty attempt.",
  };
  return { evidence, report, node, operation };
}
it("prepares an exact guarded workflow form only from current bound evidence", () => {
  const { evidence, node } = fixture();
  expect(recoveryPreset(evidence, node)).toEqual({
    path: ".github/workflows/reconcile.yml",
    ref: "refs/heads/main",
    values: {
      "recover-operation": node.recovery!.operationId,
      "reconcile-operation": "",
      "expected-state-revision": evidence.sourceRevision,
      "recover-source-revision": node.sourceSha,
    },
  });
  node.recovery!.mode = "reconcile-partial";
  expect(recoveryPreset(evidence, node)?.values).toMatchObject({
    "recover-operation": "",
    "reconcile-operation": node.recovery!.operationId,
    "recover-source-revision": "",
  });
  for (const mode of ["blocked", "unavailable"] as const) {
    node.recovery!.mode = mode;
    expect(recoveryPreset(evidence, node)).toBeNull();
  }
  node.recovery!.mode = "retry-empty";
  evidence.state = "stale";
  expect(recoveryPreset(evidence, node)).toBeNull();
  evidence.state = "current";
  evidence.sourceRevision = undefined;
  expect(recoveryPreset(evidence, node)).toBeNull();
});
it("rejects foreign, malformed, unbound and unknown recovery evidence", () => {
  expect(validRecovery(fixture().node, fixture().report.operations)).toBe(true);
  for (const mutate of [
    (f: ReturnType<typeof fixture>) => {
      f.node.recovery!.operationId = "e".repeat(64);
    },
    (f: ReturnType<typeof fixture>) => {
      f.operation.repository = "example/other";
    },
    (f: ReturnType<typeof fixture>) => {
      f.node.recovery!.runId = "124";
    },
    (f: ReturnType<typeof fixture>) => {
      f.node.holds = [];
    },
    (f: ReturnType<typeof fixture>) => {
      Object.assign(f.node.recovery!, { privateRepository: "private/secret" });
    },
    (f: ReturnType<typeof fixture>) => {
      Object.assign(f.node.recovery!, { mode: "force" });
    },
  ]) {
    const f = fixture();
    mutate(f);
    expect(validRecovery(f.node, f.report.operations)).toBe(false);
    expect(recoveryPreset(f.evidence, f.node)).toBeNull();
  }
});

it("validates recovery through the real report boundary and rejects unsupported failure diagnoses", () => {
  const { report, node } = fixture();
  const now = Date.parse(report.observedAt);
  expect(parseCoordinatorReport(report, report.policyRevision, now).state).toBe(
    "current",
  );
  Object.assign(node.recovery!, {
    failureKind: "app-access",
    runConclusion: "failure",
  });
  expect(parseCoordinatorReport(report, report.policyRevision, now).state).toBe(
    "current",
  );
  Object.assign(node.recovery!, { failureKind: "invented-cause" });
  expect(parseCoordinatorReport(report, report.policyRevision, now).state).toBe(
    "unavailable",
  );
});
it("retains the referenced old operation while keeping latest decision selection bounded", () => {
  const { evidence, report, operation } = fixture();
  report.operations = [
    operation,
    ...[1, 2, 3].map((i) => ({
      ...operation,
      id: String(i).repeat(64),
      observedAt: `2026-11-15T2${i}:00:00Z`,
    })),
  ];
  const compact = compactCoordinatorEvidence(evidence);
  expect(compact.report!.operations.map((o) => o.id)).toEqual([
    operation.id,
    "2".repeat(64),
    "3".repeat(64),
  ]);
  expect(compactCoordinatorEvidence(compact)).toEqual(compact);
});
