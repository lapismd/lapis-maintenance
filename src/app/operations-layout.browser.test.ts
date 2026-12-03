import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { mount, unmount } from "svelte";
import MaintenanceScreen from "../components/maintenance/MaintenanceScreen.svelte";
import { MaintenanceController } from "../maintenance/controller.svelte";
import { operatorFixture } from "../../catalog/operations/fixtures";
import "@lapismd/design-core/styles.css";
import "@lapismd/repository-ui/styles.css";
import "../styles/global.css";

it("starts with attention open, moves Operations filters into the header and groups all publication versions", async () => {
  const snapshot = operatorFixture();
  snapshot.coordinator!.report!.publications = [
    {
      name: "@lapismd/mira-editor",
      version: "0.0.1",
      integrity: "sha512-a",
      repository: "lapismd/mira-mde",
    },
    {
      name: "@lapismd/mira-editor",
      version: "0.0.2",
      integrity: "sha512-b",
      repository: "lapismd/mira-mde",
    },
  ];
  const execute = vi.fn();
  const controller = new MaintenanceController(
    {
      readSnapshot: async () => snapshot,
      readDetails: vi.fn(),
      refreshRepository: async () => snapshot,
    },
    { execute },
  );
  controller.view = "operations";
  await controller.refresh();
  const target = document.createElement("div");
  document.body.appendChild(target);
  const app = mount(MaintenanceScreen, {
    target,
    props: {
      controller,
      profile: {
        principal: "fixture",
        revision: 0,
        details: {
          display_name: "Fixture",
          description: "",
          avatar: null,
          email: null,
          gravatar: false,
        },
      },
      dark: false,
      onToggleTheme: () => {},
      onConnect: () => {},
    },
  });
  try {
    await expect
      .element(
        page.getByRole("button", {
          name: /^Downstream progress and attention/,
        }),
      )
      .toHaveAttribute("aria-expanded", "true");
    for (const name of [
      /^Release intents/,
      /^Automation decisions/,
      /^Verified publications/,
      /^Open GitHub issues/,
      /^Coverage gaps/,
    ])
      await expect
        .element(page.getByRole("button", { name }))
        .toHaveAttribute("aria-expanded", "false");
    expect(
      target.querySelector('[aria-label="Repository summary"]'),
    ).toBeNull();
    await page.getByRole("button", { name: "Show search and filters" }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Search maintenance items" }))
      .toBeVisible();
    await page
      .getByRole("button", { name: "Verified publications 1", exact: true })
      .click();
    await page
      .getByRole("button", {
        name: "lapismd/mira-mde 2 verified package versions published",
        exact: true,
      })
      .click();
    const table = page.getByRole("table", {
      name: "Verified versions for lapismd/mira-mde",
    });
    await expect.element(table).toBeVisible();
    expect(table.element().querySelectorAll("tbody tr")).toHaveLength(2);
    await expect
      .element(page.getByRole("link", { name: "0.0.2", exact: true }))
      .toHaveAttribute(
        "href",
        "https://www.npmjs.com/package/%40lapismd%2Fmira-editor/v/0.0.2",
      );
    await page
      .getByRole("textbox", { name: "Search maintenance items" })
      .fill("0.0.2");
    await expect
      .element(
        page.getByRole("button", {
          name: "lapismd/mira-mde 1 verified package versions published",
          exact: true,
        }),
      )
      .toBeVisible();
    expect(table.element().querySelectorAll("tbody tr")).toHaveLength(1);
    expect(execute).not.toHaveBeenCalled();
  } finally {
    controller.dispose();
    await unmount(app);
    target.remove();
  }
});
