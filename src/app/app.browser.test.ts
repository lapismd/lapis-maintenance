import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { mount, unmount } from "svelte";
import App from "./App.svelte";
import { credentialKey } from "../session/device-store";
import { themePreferenceKey } from "../session/theme-preference";
import "@lapismd/design-core/styles.css";
import "@lapismd/repository-ui/styles.css";
import "../styles/global.css";

import { hostedBrowserFixture } from "../../tests/hosted-browser-fixture";
it("restores the hosted account and theme without reading a token, then signs out", async () => {
  const fixture = hostedBrowserFixture();
  localStorage.removeItem(credentialKey);
  localStorage.setItem(themePreferenceKey, "light");
  const target = document.createElement("div");
  document.body.append(target);
  let app = mount(App, { target });
  const profile = () =>
    page.getByRole("button", {
      name: /Open profile menu for.*Browser Maintainer/,
    });
  try {
    await expect.element(profile()).toBeVisible();
    await expect
      .element(page.getByRole("heading", { name: "0 items in view" }))
      .toBeVisible();
    expect(localStorage.getItem(credentialKey)).toBeNull();
    await profile().click();
    await page.getByRole("menuitem", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Use dark theme" }).click();
    expect(localStorage.getItem(themePreferenceKey)).toBe("dark");
    await unmount(app);
    target.replaceChildren();
    app = mount(App, { target });
    await expect.element(profile()).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Refresh", exact: true }))
      .toBeEnabled();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(fixture.reads.filter((value) => value === "session")).toHaveLength(
      2,
    );
    expect(fixture.commands).toHaveLength(0);
    await profile().click();
    await page.getByRole("menuitem", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Disconnect GitHub" }).click();
    await expect
      .element(page.getByRole("button", { name: "Sign in with GitHub" }))
      .toBeVisible();
    await expect
      .element(page.getByLabelText("GitHub token"))
      .not.toBeInTheDocument();
    await expect.poll(() => fixture.state.signedOut).toBe(true);
  } finally {
    await unmount(app);
    target.remove();
    fixture.restore();
    localStorage.removeItem(themePreferenceKey);
    document.documentElement.classList.remove("dark");
  }
}, 30_000);
