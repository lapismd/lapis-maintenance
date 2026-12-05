import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { mount, unmount } from "svelte";
import App from "./App.svelte";
import "@lapismd/design-core/styles.css";
import "@lapismd/repository-ui/styles.css";
import "../styles/global.css";

import { hostedBrowserFixture } from "../../tests/hosted-browser-fixture";
it("submits one SHA-bound hosted merge and refreshes its result without browser GitHub requests", async () => {
  const fixture = hostedBrowserFixture();
  fixture.state.populated = true;
  const target = document.createElement("div");
  document.body.append(target);
  const app = mount(App, { target });
  try {
    await page
      .getByRole("button", { name: /Open card: Update verified dependency/ })
      .click();
    await expect
      .element(page.getByRole("button", { name: "Squash and merge" }))
      .toBeEnabled();
    expect(fixture.commands).toHaveLength(0);
    await page.getByRole("button", { name: "Squash and merge" }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("heading", { name: "0 items in view" }))
      .toBeVisible();
    expect(fixture.commands).toHaveLength(1);
    expect(fixture.commands[0]).toMatchObject({
      repository: fixture.repository,
      kind: "merge-pr",
      target: { kind: "pull-request", sha: fixture.sha },
      inputs: { mergeMethod: "squash" },
    });
    await expect
      .element(page.getByText("GitHub · completed", { exact: true }))
      .toBeVisible();
    await expect
      .element(page.getByText("Preview · completed", { exact: true }))
      .not.toBeInTheDocument();
  } finally {
    await unmount(app);
    target.remove();
    fixture.restore();
  }
}, 30_000);
