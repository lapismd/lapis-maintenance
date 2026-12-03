import { expect, it, vi } from "vitest";
import { operatorFixture } from "../../catalog/operations/fixtures";
import { MaintenanceController } from "./controller.svelte";
import { operationsScope } from "./operations";

it("hides deprecated Deno observations from retained app data and coordinator sections", async () => {
  const snapshot = operatorFixture();
  snapshot.repositories = [{ repository: "lapismd/ai-host", available: true }];
  snapshot.items = snapshot.items
    .slice(0, 1)
    .map((item) => ({ ...item, repository: "lapismd/ai-host" }));
  snapshot.issues = snapshot.issues!.map((item) => ({
    ...item,
    repository: "lapismd/ai-host",
  }));
  snapshot.coordinator!.report!.nodes = [
    {
      ...snapshot.coordinator!.report!.nodes[0]!,
      repository: "lapismd/ai-host",
    },
  ];
  const controller = new MaintenanceController(
    {
      readSnapshot: async () => snapshot,
      readDetails: vi.fn(),
      refreshRepository: async () => snapshot,
    },
    { execute: vi.fn() },
  );
  try {
    await controller.refresh();
    expect(controller.repositoryRows).toEqual([]);
    expect(controller.items).toEqual([]);
    const scope = operationsScope(
      controller.snapshot,
      snapshot.coordinator,
      [],
      [],
      "",
    );
    expect(scope.nodes).toEqual([]);
    expect(scope.issues).toEqual([]);
    expect(scope.matches("lapismd/ai-controller", "held")).toBe(false);
    expect(scope.matches("lapismd/lapis-ai", "held")).toBe(true);
  } finally {
    controller.dispose();
  }
});
