import { expect, it } from "vitest";
import { attentionReconciliation } from "./retention-policy";
import { snapshotFixture } from "../../catalog/fixtures";
it("does not retire a saved post-merge failure when a bounded current history cannot verify its workflow", () => {
  const saved = snapshotFixture();
  const item = saved.items.find((item) => item.id === "failure")!;
  item.postMerge = {
    branch: "main",
    workflowId: 1,
    workflow: "CI",
    event: "push",
  };
  const current = {
    ...saved,
    items: [],
    repositories: [
      {
        repository: item.repository,
        available: true,
        inventory: { pullRequests: true, workflows: true },
        postMerge: { complete: false },
      },
    ],
  };
  const value = {
    body: { schema: 1, snapshot: { ...saved, items: [item] } },
    fetchedAt: 1,
  };
  const retained = attentionReconciliation(current)(
    "maintenance-view:other-selection",
    value,
  );
  expect((retained?.body as typeof value.body).snapshot.items).toHaveLength(1);
});
