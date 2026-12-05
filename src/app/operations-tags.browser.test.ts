import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { mount, unmount } from "svelte";
import Demo from "../../catalog/operations/OperationsDemo.svelte";
import "@lapismd/design-core/styles.css";
import "@lapismd/repository-ui/styles.css";
import "../styles/global.css";

it("highlights the whole heading on tag hover and places the working disclosure after the tags", async () => {
  const target = document.createElement("div");
  document.body.append(target);
  const app = mount(Demo, { target, props: { width: 1200 } });
  try {
    const tags = page.getByRole("list", {
      name: "example/repair status tags",
      exact: true,
    });
    await expect.element(tags).toBeVisible();
    const heading = tags
      .element()
      .closest<HTMLElement>(".operations-row-heading")!;
    const toggle = heading.querySelector<HTMLButtonElement>(
      ".operations-row-toggle",
    )!;
    const chevron = heading.querySelector<HTMLElement>(
      ".operations-row-chevron",
    )!;
    await expect
      .poll(
        () =>
          chevron.getBoundingClientRect().left >=
          tags.element().getBoundingClientRect().right,
      )
      .toBe(true);
    expect(toggle.getBoundingClientRect().width).toBeGreaterThanOrEqual(
      heading.getBoundingClientRect().width - 1,
    );
    const resting = getComputedStyle(heading).backgroundColor;
    await tags.hover();
    await expect
      .poll(() => getComputedStyle(heading).backgroundColor)
      .not.toBe(resting);
    await page.elementLocator(chevron).click();
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    await page.elementLocator(chevron).click();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  } finally {
    await unmount(app);
    target.remove();
  }
});

it("uses the public measured tag dropdown without opening the operation, then restores inline tags when widened", async () => {
  const target = document.createElement("div");
  document.body.append(target);
  const app = mount(Demo, { target, props: { width: 360 } });
  try {
    const tags = page.getByRole("list", {
      name: "example/repair status tags",
      exact: true,
    });
    await expect.element(tags).toBeVisible();
    const root = tags
      .element()
      .closest<HTMLElement>('[data-ui-component="tag-list"]')!;
    expect(root).not.toBeNull();
    const row = root.closest(".operations-timeline-row")!;
    const toggle = row.querySelector<HTMLButtonElement>(
      ".operations-row-toggle",
    )!;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    const overflow = tags.getByRole("button", {
      name: /more .*status tags; show all 3/,
    });
    await expect.element(overflow).toBeVisible();
    expect(toggle.contains(overflow.element())).toBe(false);
    await overflow.click();
    const popup = page.getByRole("dialog", {
      name: "example/repair status tags (3)",
    });
    await expect.element(popup).toBeVisible();
    const values = Array.from(
      popup.element().querySelectorAll('[data-ui-part="tag-label"]'),
      (el) => el.textContent,
    );
    expect(values).toEqual(["held", "github unknown", "branch reconciliation"]);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await page
      .getByRole("button", { name: "Close example/repair status tags" })
      .click();
    await expect.element(popup).not.toBeInTheDocument();
    await expect
      .poll(() => document.activeElement === overflow.element())
      .toBe(true);
    (target.querySelector(".maintenance-app") as HTMLElement).style.width =
      "1200px";
    await expect.element(overflow).not.toBeInTheDocument();
    expect(
      tags
        .element()
        .querySelectorAll('[data-ui-part="row"] [data-ui-part="tag-label"]'),
    ).toHaveLength(3);
  } finally {
    await unmount(app);
    target.remove();
  }
});
