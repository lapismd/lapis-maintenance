import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { mount, unmount } from "svelte";
import App from "./App.svelte";
import { IndexedDbResponseCache } from "../cache/indexeddb-cache";
import { viewKey } from "../cache/view-cache";
import type { MaintenanceSnapshot } from "../maintenance/types";
import "@lapismd/design-core/styles.css";
import "@lapismd/repository-ui/styles.css";
import "../styles/global.css";

import { hostedBrowserFixture } from "../../tests/hosted-browser-fixture";
it("opens real cached cards only after server identity and keeps their commands disabled until synchronized authority arrives", async () => {
  const fixture = hostedBrowserFixture();
  fixture.state.populated = true;
  const target = document.createElement("div");
  document.body.append(target);
  let app = mount(App, { target });
  let releaseAuth!: () => void, release!: () => void;
  const card = () =>
    page.getByRole("button", { name: /Open card: Update verified dependency/ });
  try {
    await expect.element(card()).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Refresh", exact: true }))
      .toBeEnabled();
    await unmount(app);
    target.replaceChildren();
    const cache = await IndexedDbResponseCache.open(
      `hosted:${location.origin}:${fixture.partition}`,
    );
    const key = viewKey({ additions: [], exclusions: [] }),
      record = (await cache.get(key))!;
    const snapshot = (record.body as { snapshot: MaintenanceSnapshot })
      .snapshot;
    snapshot.fetchedAt = new Date(Date.now() - 600_001).toISOString();
    await cache.put(key, { ...record, body: { schema: 1, snapshot } });
    await cache.close();
    fixture.state.blockIdentity = new Promise<void>((resolve) => {
      releaseAuth = resolve;
    });
    fixture.state.blockSnapshot = new Promise<void>((resolve) => {
      release = resolve;
    });
    app = mount(App, { target });
    await expect
      .element(page.getByText("Checking your session…"))
      .toBeVisible();
    await expect.element(card()).not.toBeInTheDocument();
    releaseAuth();
    await expect.element(card()).toBeVisible();
    await card().click();
    await expect
      .element(page.getByRole("button", { name: "Squash and merge" }))
      .toBeDisabled();
    release();
    await expect
      .element(page.getByRole("button", { name: "Refresh", exact: true }))
      .toBeEnabled();
    expect(target.querySelector(".maintenance-card-spinner")).toBeNull();
    expect(fixture.commands).toHaveLength(0);
  } finally {
    releaseAuth?.();
    release?.();
    await unmount(app);
    target.remove();
    fixture.restore();
    const cache = await IndexedDbResponseCache.open(
      `hosted:${location.origin}:${fixture.partition}`,
    );
    await cache.clear();
    await cache.close();
  }
}, 30_000);
