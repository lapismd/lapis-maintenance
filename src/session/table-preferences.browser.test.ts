import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { mount, unmount } from "svelte";
import Demo from "../../catalog/lists/ListDemo.svelte";
import {
  BrowserTablePreferenceStore,
  tablePreferenceKey,
} from "./table-preferences";
import "@lapismd/design-core/styles.css";
import "@lapismd/repository-ui/styles.css";
import "../styles/global.css";

it("restores density, filters, sorting and shown filters after remount from browser storage", async () => {
  const key = tablePreferenceKey("repository:example/design:pull-request");
  localStorage.removeItem(key);
  const target = document.createElement("div");
  document.body.appendChild(target);
  const create = () =>
    mount(Demo, {
      target,
      props: {
        surface: "standalone",
        preferences: new BrowserTablePreferenceStore(),
      },
    });
  let app = create();
  try {
    const list = page.getByRole("region", {
      name: "Pull requests",
      exact: true,
    });
    await list.getByRole("radio", { name: "Show compact rows" }).click();
    await list
      .getByRole("button", { name: "Filter Status", exact: true })
      .click();
    await page
      .getByRole("menuitemcheckbox", { name: "Failed", exact: true })
      .click();
    await page
      .getByRole("menuitemradio", { name: "Descending", exact: true })
      .click();
    await userEvent.keyboard("{Escape}");
    await list
      .getByRole("button", { name: "Choose filter columns", exact: true })
      .click();
    await page
      .getByRole("menuitemcheckbox", { name: "Category", exact: true })
      .click();
    await userEvent.keyboard("{Escape}");
    await expect
      .poll(() => JSON.parse(localStorage.getItem(key) ?? "null")?.shown)
      .toEqual(["status"]);
    await unmount(app);
    app = create();
    await expect.element(list).toHaveAttribute("data-density", "compact");
    expect(list.element().querySelectorAll("li")).toHaveLength(1);
    expect(
      list.element().querySelector('[aria-label="Filter Category"]'),
    ).toBeNull();
    await expect
      .element(
        list.getByRole("button", { name: "Filter Status 1", exact: true }),
      )
      .toBeVisible();
    await list
      .getByRole("button", { name: "Filter Status 1", exact: true })
      .click();
    await expect
      .element(
        page.getByRole("menuitemradio", { name: "Descending", exact: true }),
      )
      .toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{Escape}");
  } finally {
    await unmount(app);
    target.remove();
    localStorage.removeItem(key);
  }
});
