import { describe, expect, it } from "vitest";
import { parseCoordinatorReport } from "./coordinator-report";
const now = Date.parse("2026-11-15T20:00:00Z");
const revision = "a".repeat(40);
const report = () => ({
  schemaVersion: 1,
  kind: "lapis-dependency-waves",
  observedAt: new Date(now).toISOString(),
  policyRevision: revision,
  generation: 1,
  reportId: "b".repeat(64),
  nodes: [],
  releases: [],
  publications: [],
  operations: [],
  coverage: [],
});
it("validates optional publication ownership while preserving legacy receipts", () => {
  const value = {
    ...report(),
    publications: [
      {
        name: "@lapismd/mira",
        version: "0.1.0",
        integrity: "sha512-fixture",
        repository: "lapismd/mira-mde",
      },
    ],
  };
  expect(parseCoordinatorReport(value, revision, now).state).toBe("current");
  value.publications[0]!.repository = "../private";
  expect(parseCoordinatorReport(value, revision, now).state).toBe(
    "unavailable",
  );
});
describe("coordinator report boundary", () => {
  it("validates publication and registry observation dates without inventing them for legacy receipts", () => {
    const publication = {
      name: "@example/ui",
      version: "1.0.0",
      integrity: "sha512-fixture",
      publishedAt: "2026-11-14T12:30:00.000Z",
      registryObservedAt: new Date(now).toISOString(),
    };
    expect(
      parseCoordinatorReport(
        { ...report(), publications: [publication] },
        revision,
        now,
      ).state,
    ).toBe("current");
    for (const field of ["publishedAt", "registryObservedAt"] as const) {
      for (const invalid of [
        "not-a-date",
        "2099-01-01T00:00:00.000Z",
        "2026-02-31T12:30:00.000Z",
      ]) {
        expect(
          parseCoordinatorReport(
            {
              ...report(),
              publications: [{ ...publication, [field]: invalid }],
            },
            revision,
            now,
          ).state,
        ).toBe("unavailable");
      }
    }
    const legacy = {
      name: publication.name,
      version: publication.version,
      integrity: publication.integrity,
    };
    expect(
      parseCoordinatorReport(
        { ...report(), publications: [legacy] },
        revision,
        now,
      ).report?.publications[0]?.publishedAt,
    ).toBeUndefined();
  });
  it("accepts a current version1 public report", () =>
    expect(parseCoordinatorReport(report(), revision, now).state).toBe(
      "current",
    ));
  it("rejects unknown versions and malformed decisions", () => {
    expect(
      parseCoordinatorReport({ ...report(), schemaVersion: 2 }, revision, now)
        .state,
    ).toBe("unsupported");
    expect(
      parseCoordinatorReport(
        { ...report(), nodes: [{ repository: "private/secret" }] },
        revision,
        now,
      ).state,
    ).toBe("unavailable");
  });
  it("labels old reports and policy revisions stale while retaining evidence", () => {
    expect(parseCoordinatorReport(report(), "c".repeat(40), now).state).toBe(
      "stale",
    );
    expect(
      parseCoordinatorReport(report(), revision, now + 25 * 3600000).state,
    ).toBe("stale");
  });
});
it("validates a populated version1 report including operation decision reasons", async () => {
  const { operatorFixture } = await import("../../catalog/operations/fixtures");
  const evidence = parseCoordinatorReport(
    operatorFixture().coordinator!.report,
    revision,
    now,
  );
  expect(evidence.state).toBe("current");
  expect(evidence.report?.operations[0]?.reason).toContain("qualification");
  expect(evidence.report?.nodes[0]?.admittedUpdates).toEqual([]);
  const malformed = structuredClone(operatorFixture().coordinator!.report!);
  malformed.nodes[0]!.admittedUpdates = [
    {
      name: "@example/unknown",
      current: "1.0.0",
      target: "9.0.0",
      compatibility: "breaking",
    },
  ];
  expect(parseCoordinatorReport(malformed, revision, now).state).toBe(
    "unavailable",
  );
});
it("pins report reads to a resolved immutable branch commit", async () => {
  const { readCoordinatorReport } = await import("./coordinator-report");
  const { vi } = await import("vitest");
  const read = vi.fn(async (path: string) =>
    path.includes("git/ref/")
      ? { object: { sha: "d".repeat(40) } }
      : path.endsWith("commits/main")
        ? { sha: revision }
        : report(),
  );
  const result = await readCoordinatorReport(
    { read } as unknown as import("./transport").GithubTransport,
    new AbortController().signal,
    {},
    now,
  );
  expect(result.state).toBe("current");
  expect(result.sourceRevision).toBe("d".repeat(40));
  expect(read.mock.calls[2]?.[0]).toBe(
    `/repos/lapismd/dependency-automation/contents/report.json?ref=${"d".repeat(40)}`,
  );
});

it("rejects invalid or future decision times before selecting latest repository values", async () => {
  const { operatorFixture } = await import("../../catalog/operations/fixtures");
  for (const observedAt of [
    "not-a-time",
    new Date(now + 3_600_000).toISOString(),
  ]) {
    const value = operatorFixture().coordinator!.report!;
    value.operations[0]!.observedAt = observedAt;
    expect(parseCoordinatorReport(value, revision, now).state).toBe(
      "unavailable",
    );
  }
});

it("validates scoped collection receipts against public report nodes", () => {
  const node = {
    visibility: "public",
    repository: "lapismd/source",
    sourceSha: revision,
    operationId: "op",
    status: "held",
    holds: ["incomplete public source coverage"],
    waits: [],
    updates: [],
    acceptance: { state: "unknown", reason: "collection" },
    ownership: { state: "unknown", reason: "collection" },
  };
  const value = {
    ...report(),
    nodes: [node],
    coverage: [
      {
        opaqueId: "c".repeat(64),
        reason: "source metadata unavailable; ownership verified",
        scope: "dependency-chain",
        repository: node.repository,
        sourceSha: revision,
        affectedRepositories: [node.repository],
      },
    ],
  };
  expect(parseCoordinatorReport(value, revision, now).state).toBe("current");
  for (const patch of [
    { scope: "private" },
    { repository: "lapismd/private" },
    { sourceSha: "d".repeat(40) },
    { affectedRepositories: [] },
    { affectedRepositories: ["lapismd/private"] },
    { affectedRepositories: [node.repository, node.repository] },
    { privateRepository: "confidential" },
  ]) {
    expect(
      parseCoordinatorReport(
        { ...value, coverage: [{ ...value.coverage[0], ...patch }] },
        revision,
        now,
      ).state,
    ).toBe("unavailable");
  }
});
