import { expect, it, vi } from "vitest";
import { mount, unmount } from "svelte";
import { MaintenanceController } from "../maintenance/controller.svelte";
import OperationsPanel from "../components/maintenance-operations/OperationsPanel.svelte";
import { operatorFixture } from "../../catalog/operations/fixtures";
import "@lapismd/design-core/styles.css";
import "@lapismd/repository-ui/styles.css";
import "../styles/global.css";

it("keeps maintenance operations and manual controls without an AI queue or report reads", async () => {
  const snapshot = operatorFixture();
  const readAutocraftReport = vi.fn();
  const execute = vi.fn();
  const read = {
    readSnapshot: async () => snapshot,
    refreshRepository: async () => snapshot,
    readDetails: vi.fn(),
    readCoordinatorReport: async () => snapshot.coordinator!,
    readAutocraftReport,
  };
  const controller = new MaintenanceController(read, { execute });
  await controller.refresh();
  const target = document.createElement("div");
  document.body.append(target);
  const app = mount(OperationsPanel, { target, props: { controller } });
  try {
    await controller.reports.refresh(true);
    expect(target.textContent).toContain("Dependency and release operations");
    expect(target.textContent).not.toContain("AutoCraft agent queue");
    expect(readAutocraftReport).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  } finally {
    await unmount(app);
    controller.dispose();
    target.remove();
  }
});
