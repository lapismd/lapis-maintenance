import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { mount, unmount } from "svelte";
import OperationsNodeDetails from "../components/maintenance-operations/OperationsNodeDetails.svelte";
import { MaintenanceController } from "../maintenance/controller.svelte";
import { currentRepositoryOperation } from "../maintenance/operations-current";
import { operatorFixture } from "../../catalog/operations/fixtures";
import "@lapismd/design-core/styles.css";
import "@lapismd/repository-ui/styles.css";
import "../styles/global.css";

for (const source of ["aligned", "different", "unknown"] as const)
  it(`explains pre-PR source preparation with exact file links and ${source} source freshness`, async () => {
    const snapshot = operatorFixture();
    const node = snapshot.coordinator!.report!.nodes[0]!;
    node.repository = "lapismd/lapis-notes";
    node.attention = [
      {
        code: "source-preparation",
        category: "source-preparation",
        summary: "@lapis-notes/search is outside automatic preparation",
        detail:
          "@lapis-notes/search 0.1.12 → 0.1.15 in package.json (devDependencies). The source policy only allows @lapismd/design-core; @lapis-notes/search is not included.",
        remediation:
          "In lapismd/lapis-notes, prepare a reviewed PR to extend .github/dependency-automation/canonical-intake.json and its source-owned preparation checks/spec coverage for @lapis-notes/search before retrying automation.",
        repository: node.repository,
        sourceSha: node.sourceSha,
        package: "@lapis-notes/search",
        path: "package.json",
      },
    ];
    snapshot.items = [];
    snapshot.repositories = [
      {
        repository: node.repository,
        available: true,
        inventory: { pullRequests: true, workflows: true },
        actions: {
          branch: "main",
          sha:
            source === "unknown"
              ? undefined
              : source === "aligned"
                ? node.sourceSha
                : "f".repeat(40),
          state: "passed",
          workflows: 1,
        },
      },
    ];
    const execute = vi.fn();
    const controller = new MaintenanceController(
      {
        readSnapshot: async () => snapshot,
        refreshRepository: async () => snapshot,
        readDetails: vi.fn(),
      },
      { execute },
    );
    await controller.refresh();
    const target = document.createElement("div");
    document.body.appendChild(target);
    const app = mount(OperationsNodeDetails, {
      target,
      props: {
        node,
        controller,
        policy: "b".repeat(40),
        current: currentRepositoryOperation(snapshot, node),
        evidenceState: "current",
      },
    });
    try {
      await expect
        .element(page.getByText("Next step:", { exact: true }))
        .toBeVisible();
      await expect
        .element(page.getByText(`Next step: ${node.attention[0]!.remediation}`))
        .toBeVisible();
      await expect
        .element(
          page.getByRole("link", { name: "Open affected file: package.json" }),
        )
        .toHaveAttribute(
          "href",
          `https://github.com/${node.repository}/blob/${node.sourceSha}/package.json`,
        );
      await expect
        .element(page.getByRole("link", { name: "Review preparation policy" }))
        .toHaveAttribute(
          "href",
          `https://github.com/${node.repository}/blob/${node.sourceSha}/.github/dependency-automation/canonical-intake.json`,
        );
      await expect
        .element(
          page.getByText(
            "Preparation is blocked before a PR can be created. Follow the source change described above; rerunning a workflow cannot extend its supported scope.",
          ),
        )
        .toBeVisible();
      if (source !== "aligned")
        await expect
          .element(
            page.getByText(
              "These instructions describe the reported source revision. Recheck them against the current default branch before changing code; the source match is unverified.",
            ),
          )
          .toBeVisible();
      else
        expect(target.textContent).not.toContain(
          "the source match is unverified",
        );
      expect(execute).not.toHaveBeenCalled();
    } finally {
      controller.dispose();
      await unmount(app);
      target.remove();
    }
  });
