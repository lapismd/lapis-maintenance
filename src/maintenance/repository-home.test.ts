import { expect, it } from "vitest";
import { repositoryHome } from "./repository-home";
import type { MaintenanceSnapshot } from "./types";
import type { CoordinatorEvidence } from "./operator-types";

it("collects one repository's queue and coordinator releases without reading", () => {
  const snapshot = {
    fetchedAt: "2026-11-29T00:00:00Z",
    repositories: [
      {
        repository: "lapismd/lapis-notes",
        available: true,
        actions: { branch: "main", state: "passed", workflows: 1 },
      },
    ],
    issues: [
      {
        id: 1,
        number: 4,
        repository: "lapismd/lapis-notes",
        title: "Notes issue",
        url: "https://github.com/lapismd/lapis-notes/issues/4",
        updatedAt: "2026-11-29T00:00:00Z",
        category: "product",
      },
    ],
    items: [
      {
        id: "pr",
        repository: "lapismd/lapis-notes",
        title: "Notes PR",
        kind: "pull-request",
        status: "review-needed",
        category: "product",
        updatedAt: "2026-11-29T00:00:00Z",
        url: "https://github.com/lapismd/lapis-notes/pull/1",
        reasons: [],
        target: { kind: "pull-request", sha: "a".repeat(40) },
        actions: [],
      },
      {
        id: "run",
        repository: "lapismd/other",
        title: "Other run",
        kind: "workflow",
        status: "failed",
        category: "product",
        updatedAt: "2026-11-29T00:00:00Z",
        url: "https://github.com/lapismd/other/actions/runs/1",
        reasons: [],
        target: {
          kind: "workflow",
          sha: "b".repeat(40),
          runId: 1,
          attempt: 1,
        },
        actions: [],
      },
    ],
  } satisfies MaintenanceSnapshot;
  const evidence = {
    state: "current",
    reason: "current",
    report: {
      schemaVersion: 1,
      kind: "lapis-dependency-waves",
      reportId: "a".repeat(40),
      observedAt: "2026-11-29T00:00:00Z",
      policyRevision: "b".repeat(40),
      generation: 1,
      coverage: [],
      nodes: [],
      publications: [],
      operations: [],
      releases: [
        {
          name: "notes",
          repository: "lapismd/lapis-notes",
          sourceSha: "c".repeat(40),
          baseline: "1.0.0",
          status: "published",
          version: "1.2.0",
          requires: [],
        },
      ],
    },
  } satisfies CoordinatorEvidence;
  expect(
    repositoryHome(snapshot, evidence, "lapismd/lapis-notes"),
  ).toMatchObject({
    name: "lapis-notes",
    pullRequests: [{ id: "pr" }],
    workflows: [],
    issues: [{ number: 4 }],
    releases: [{ name: "notes", version: "1.2.0", status: "published" }],
  });
});
