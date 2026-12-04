import { expect, it } from "vitest";
import { operatorFixture } from "../../catalog/operations/fixtures";
import { operationNeedsAttention, operationsScope } from "./operations";
it("counts actionable operations and issues without treating routine waits as attention", () => {
  const snapshot = operatorFixture();
  expect(
    snapshot.coordinator!.report!.nodes.map(operationNeedsAttention),
  ).toEqual([false, true, true, true]);
  const scope = operationsScope(snapshot, snapshot.coordinator, [], [], "");
  expect(scope.attention).toHaveLength(3);
  expect(scope.attention.length + scope.issues.length).toBe(4);
});
it("intersects repository, branch state and search filters without widening empty matches", () => {
  const snapshot = operatorFixture();
  snapshot.repositories = [
    {
      repository: "example/repair",
      available: true,
      actions: {
        state: "failed",
        branch: "main",
        workflows: 1,
        reason: "Failed",
      },
    },
    {
      repository: "example/compatibility",
      available: true,
      actions: {
        state: "passed",
        branch: "main",
        workflows: 1,
        reason: "Passed",
      },
    },
  ];
  expect(
    operationsScope(
      snapshot,
      snapshot.coordinator,
      [],
      ["failed"],
      "",
    ).attention.map((n) => n.repository),
  ).toEqual(["example/repair"]);
  expect(
    operationsScope(
      snapshot,
      snapshot.coordinator,
      ["example/compatibility"],
      ["failed"],
      "",
    ).nodes,
  ).toEqual([]);
  expect(
    operationsScope(
      snapshot,
      snapshot.coordinator,
      [],
      [],
      "publication",
    ).nodes.map((n) => n.repository),
  ).toEqual(["example/publisher"]);
});

it("groups legacy coordinator coverage without counting it as a repository task", () => {
  const snapshot = operatorFixture();
  const report = snapshot.coordinator!.report!;
  report.nodes = report.nodes.slice(0, 1).map((node) => ({
    ...node,
    status: "held",
    holds: ["incomplete public source coverage"],
    waits: [],
    updates: [],
    branchHolds: [],
    attention: [
      {
        code: "explicit-hold",
        category: "other",
        summary: "incomplete public source coverage",
        detail: "incomplete public source coverage",
        remediation:
          "Review this hold in the source repository, then refresh coordinator evidence.",
      },
    ],
  }));
  const before = JSON.stringify(report);
  const scope = operationsScope(snapshot, snapshot.coordinator, [], [], "");
  expect(scope.attention).toHaveLength(0);
  expect(scope.nodes[0]!.status).toBe("collection-wait");
  expect(scope.nodes[0]!.holds).toEqual([]);
  expect(scope.nodes[0]!.attention).toEqual([]);
  expect(JSON.stringify(report)).toBe(before);
});

it("keeps genuine repository holds when a shared collection gap is also present", () => {
  const snapshot = operatorFixture(),
    report = snapshot.coordinator!.report!;
  report.nodes = report.nodes.slice(0, 1).map((node) => ({
    ...node,
    status: "held",
    holds: ["incomplete public source coverage", "source preparation required"],
    attention: [],
    waits: [],
    updates: [],
  }));
  const scope = operationsScope(snapshot, snapshot.coordinator, [], [], "");
  expect(scope.attention).toHaveLength(1);
  expect(scope.nodes[0]!.holds).toEqual(["source preparation required"]);
  expect(scope.collectionAttention).toBe(1);
});

it("shows scoped collection only for affected repository filters and retains unbacked holds", () => {
  const snapshot = operatorFixture(),
    report = snapshot.coordinator!.report!;
  const first = report.nodes[0]!;
  report.coverage = [
    {
      opaqueId: "ref",
      reason: "source metadata unavailable",
      scope: "dependency-chain",
      repository: first.repository,
      sourceSha: first.sourceSha,
      affectedRepositories: [first.repository],
    },
  ];
  expect(
    operationsScope(snapshot, snapshot.coordinator, [first.repository], [], "")
      .collectionAttention,
  ).toBe(1);
  expect(
    operationsScope(
      snapshot,
      snapshot.coordinator,
      [report.nodes[1]!.repository],
      [],
      "",
    ).collectionAttention,
  ).toBe(0);
  expect(
    operationsScope(
      snapshot,
      snapshot.coordinator,
      [],
      [],
      "Coordinator collection",
    ).collectionAttention,
  ).toBe(1);
  report.coverage = [];
  first.status = "held";
  first.holds = ["incomplete public source coverage"];
  expect(
    operationsScope(snapshot, snapshot.coordinator, [first.repository], [], "")
      .attention,
  ).toHaveLength(1);
});
