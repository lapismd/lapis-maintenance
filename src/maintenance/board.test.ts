import { expect, it } from "vitest";
import { maintenanceColumns } from "./board";
import { snapshotFixture } from "../../catalog/fixtures";

it("gives running work a separate lane while retaining every item exactly once", () => {
  const snapshot = snapshotFixture();
  const columns = maintenanceColumns(snapshot.items, snapshot.fetchedAt);
  const running = columns.find((column) => column.label === "Running");
  expect(running?.cards.map((card) => card.id)).toEqual(["running"]);
  const activity = columns.find((column) => column.label === "Activity")!;
  expect(activity.cards.map((card) => card.id).sort()).toEqual([
    "cancelled",
    "dependency",
  ]);
  const ids = columns.flatMap((column) => column.cards.map((card) => card.id));
  expect(ids.toSorted()).toEqual(
    snapshot.items.map((item) => item.id).toSorted(),
  );
  expect(new Set(ids).size).toBe(ids.length);
});

it("puts post-merge failures in a dedicated lane exactly once and scopes the repository overview to the same items", async () => {
  const { repositoryHome } = await import("./repository-home");
  const snapshot = snapshotFixture();
  const item = snapshot.items.find(
    (item) => item.kind === "workflow" && item.status === "failed",
  )!;
  Object.assign(item, {
    postMerge: { branch: "main", workflow: "CI", workflowId: 1, event: "push" },
  });
  const columns = maintenanceColumns(snapshot.items);
  expect(
    columns
      .find((lane) => lane.id === "post-merge")
      ?.cards.map((card) => card.id),
  ).toEqual([item.id]);
  expect(columns.find((lane) => lane.id === "failed")?.cards).toEqual([]);
  expect(
    columns.flatMap((lane) => lane.cards).filter((card) => card.id === item.id),
  ).toHaveLength(1);
  expect(repositoryHome(snapshot, null, item.repository)).toMatchObject({
    postMergeFailures: [{ id: item.id }],
  });
  expect(repositoryHome(snapshot, null, "other/repository")).toMatchObject({
    postMergeFailures: [],
  });
});
