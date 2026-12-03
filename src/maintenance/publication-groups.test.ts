import { expect, it } from "vitest";
import { operatorFixture } from "../../catalog/operations/fixtures";
import { publicationGroups } from "./publication-groups";
it("groups every version by verified repository, preserves unknown owners and filters individual versions", () => {
  const report = operatorFixture().coordinator!.report!;
  report.publications = [
    {
      name: "@lapismd/mira-editor",
      version: "0.0.2",
      integrity: "sha512-a",
      repository: "lapismd/mira-mde",
    },
    {
      name: "@lapismd/mira-editor",
      version: "0.0.10",
      integrity: "sha512-b",
      repository: "lapismd/mira-mde",
    },
    {
      name: "@lapismd/mira-plugin-ai",
      version: "0.0.1",
      integrity: "sha512-c",
      repository: "lapismd/mira-mde",
    },
    { name: "@lapismd/unknown", version: "0.1.0", integrity: "sha512-d" },
  ];
  const before = JSON.stringify(report);
  const groups = publicationGroups(report, () => true);
  expect(groups).toHaveLength(2);
  expect(groups[0]!.repository).toBe("lapismd/mira-mde");
  expect(groups[0]!.publications.map((p) => p.version)).toEqual([
    "0.0.10",
    "0.0.2",
    "0.0.1",
  ]);
  expect(groups[1]!.repository).toBeUndefined();
  expect(groups[1]!.publications[0]!.integrity).toBe("sha512-d");
  expect(
    publicationGroups(
      report,
      (repo, text) => repo === "lapismd/mira-mde" && text!.includes("0.0.10"),
    )[0]!.publications,
  ).toHaveLength(1);
  expect(JSON.stringify(report)).toBe(before);
});
