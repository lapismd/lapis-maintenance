import { expect, it, vi } from "vitest";
import { MaintenanceCommands } from "./commands.svelte";
import type { MaintenanceCommand, MaintenanceItem } from "./types";
it("does not reuse durable request identities when a controller is recreated", async () => {
  const requests: MaintenanceCommand[] = [];
  const item: MaintenanceItem = {
    id: "run:lapismd/example:3",
    repository: "lapismd/example",
    title: "Fixture run",
    kind: "workflow",
    status: "failed",
    category: "product",
    updatedAt: "",
    url: "",
    reasons: [],
    target: { kind: "workflow", sha: "a".repeat(40), runId: 3, attempt: 1 },
    actions: [{ kind: "rerun-failed", label: "Rerun", available: true }],
  };
  for (let reload = 0; reload < 2; reload++) {
    const commands = new MaintenanceCommands(
      {
        readSnapshot: vi.fn(),
        refreshRepository: vi.fn(),
        readDetails: vi.fn(),
      },
      {
        execute: async (command) => {
          requests.push(command);
          return { status: "accepted", message: "Fixture accepted" };
        },
      },
      async () => {},
    );
    await commands.invoke(item, "rerun-failed");
    commands.dispose();
  }
  expect(requests).toHaveLength(2);
  expect(requests[0]!.requestId).not.toBe(requests[1]!.requestId);
});
