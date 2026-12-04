import type {
  MaintenanceSnapshot,
  MaintenanceItem,
} from "../../src/maintenance/types";
import { operatorFixture } from "../operations/fixtures";

/** Invented review data, never a capture of private or live repository state. */
export function listFixture(
  empty = false,
  packageCount = 0,
): MaintenanceSnapshot {
  const snapshot = operatorFixture();
  const report = snapshot.coordinator!.report!;
  const repository = "example/design";
  const packages = ["@example/agent-ui", "@example/repository-ui"];
  const versions = ["0.2.11", "0.2.9", "0.2.8", "0.2.6", "0.2.5", "0.2.4"];
  report.publications = packages.flatMap((name, packageIndex) =>
    versions.map((version, index) => ({
      name,
      version,
      repository,
      integrity: `sha512-${String(packageIndex + 1).repeat(20)}${String(index + 1).repeat(65)}==`,
      publishedAt: new Date(
        Date.parse(report.observedAt) - (index + 1) * 86400000,
      ).toISOString(),
      registryObservedAt: report.observedAt,
    })),
  );
  if (packageCount) {
    const publication = report.publications[0]!;
    report.publications = Array.from({ length: packageCount }, (_, index) => ({
      ...publication,
      name: `@example/package-${String(index).padStart(2, "0")}`,
    }));
  }
  report.publications.push({
    name: "@example/editor",
    version: "1.4.2",
    repository: "example/editor",
    integrity: `sha512-${"a".repeat(85)}==`,
  });
  report.releases = [
    {
      name: packages[0]!,
      repository,
      sourceSha: "a".repeat(40),
      baseline: "0.2.9",
      version: "0.2.11",
      status: "published",
      requires: [],
    },
    {
      name: packages[1]!,
      repository,
      sourceSha: "a".repeat(40),
      baseline: "0.2.8",
      version: "0.2.11",
      status: "waiting",
      requires: [],
    },
    {
      name: "@example/theme",
      repository,
      sourceSha: "a".repeat(40),
      baseline: "1.0.0",
      status: "held",
      requires: [],
    },
  ];
  snapshot.items = empty
    ? []
    : [
        [
          "Refresh compatible first-party dependencies",
          "review-needed",
          "dependency",
        ],
        ["Bump the Storybook group with 6 updates", "failed", "dependency"],
        [
          "Add keyboard navigation to repository search",
          "review-needed",
          "product",
        ],
        ["Prepare the next editor release", "draft", "release"],
        ["Update package metadata and release notes", "passed", "versioning"],
      ].map(
        ([title, status, category], index) =>
          ({
            id: `pr:${repository}:${64 - index}`,
            repository,
            title,
            number: 64 - index,
            kind: "pull-request",
            status,
            category,
            updatedAt: report.observedAt,
            url: `https://github.com/${repository}/pull/${64 - index}`,
            reasons: [
              index === 1
                ? "One required check needs attention."
                : "Current head observed; fixture only.",
            ],
            target: { kind: "pull-request", sha: "a".repeat(40) },
            actions: [],
            draft: status === "draft",
          }) as MaintenanceItem,
      );
  if (!empty)
    snapshot.items.push(
      ...["passed", "failed", "running"].map(
        (status, index) =>
          ({
            id: `run:${repository}:${4100 + index}`,
            repository,
            title: [
              "Check dependency updates",
              "Publish approved packages",
              "Validate main branch",
            ][index]!,
            kind: "workflow",
            status,
            category: "product",
            updatedAt: report.observedAt,
            url: `https://github.com/${repository}/actions/runs/${4100 + index}`,
            reasons: ["Current default-branch workflow observation."],
            target: {
              kind: "workflow",
              sha: "a".repeat(40),
              runId: 4100 + index,
              attempt: 1,
            },
            actions: [],
          }) as MaintenanceItem,
      ),
    );
  snapshot.repositories.push({
    repository,
    available: true,
    inventory: { pullRequests: true, workflows: true },
  });
  return snapshot;
}
