import { expect, it, vi } from "vitest";
import { AutomationController } from "./controller.svelte";
import { automationFixture } from "../../../catalog/automation/fixtures";
import { defaultAutomationPolicy } from "./policy";
import { automationReadiness } from "./readiness";
import type { AutomationSnapshot } from "./types";

it("retains saved state and drafts on conflict, then explicitly reloads", async () => {
  const fixture = automationFixture("conflict");
  const controller = new AutomationController(fixture.port);
  await controller.load();
  await controller.save(
    null,
    { ...defaultAutomationPolicy(), autoMerge: false },
    0,
  );
  expect(controller.saveError).toMatch(/settings changed/);
  expect(controller.snapshot?.revision).toBe(0);
  expect(controller.editEpoch).toBe(0);
  await controller.load(true);
  expect(controller.saveError).toBe("");
  expect(controller.editEpoch).toBe(1);
  controller.dispose();
});

it("ignores superseded reads and late session results and never retries a save", async () => {
  const snapshot = automationFixture().initial();
  const reads: ((value: AutomationSnapshot) => void)[] = [];
  let finishSave!: (value: AutomationSnapshot) => void;
  const save = vi.fn(
    () =>
      new Promise<AutomationSnapshot>((resolve) => {
        finishSave = resolve;
      }),
  );
  const controller = new AutomationController({
    read: () => new Promise((resolve) => reads.push(resolve)),
    save,
  });
  const first = controller.load(),
    second = controller.load();
  reads[1]!(snapshot);
  await second;
  reads[0]!({ ...snapshot, revision: 20 });
  await first;
  expect(controller.snapshot?.revision).toBe(0);
  const pending = controller.save(null, defaultAutomationPolicy(), 0);
  await controller.save(null, defaultAutomationPolicy(), 0);
  controller.dispose();
  finishSave({ ...snapshot, revision: 1 });
  await pending;
  expect(save).toHaveBeenCalledTimes(1);
  expect(controller.snapshot).toBeNull();
  expect(controller.notice).toBe("");
});

it("distinguishes desired policy, source setup, pending application and stale observations", () => {
  const s = automationFixture().initial(),
    repository = s.repositories[0]!;
  expect(automationReadiness(s, repository).state).toBe("Needs source setup");
  s.application!.repositories[0]!.supportedPackages = [
    "@lapis-notes/api",
    "@lapismd/design-core",
  ];
  expect(automationReadiness(s, repository).state).toBe("Ready");
  s.revision++;
  expect(automationReadiness(s, repository).state).toBe("Pending application");
  s.application!.revision = s.revision;
  expect(automationReadiness(s, repository, Date.now() + 7_300_000).state).toBe(
    "Unknown",
  );
  s.document.overrides[repository] = {
    ...defaultAutomationPolicy(),
    enabled: false,
    reason: "Source review",
  };
  expect(automationReadiness(s, repository).detail).toBe("Source review");
});
