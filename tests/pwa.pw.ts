import { test, expect } from "playwright/test";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { servePwa } from "./pwa-server.mjs";
let server: Awaited<ReturnType<typeof servePwa>>, directory: string;
test.beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "maintenance-pages-retirement-"));
  await cp("dist", directory, { recursive: true });
  await writeFile(
    join(directory, "bootstrap.html"),
    "<!doctype html><title>Previous installation</title>",
  );
  await writeFile(
    join(directory, "legacy-worker.js"),
    `self.addEventListener('install', e => e.waitUntil(self.skipWaiting())); self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));`,
  );
  server = await servePwa(directory);
});
test.afterAll(async () => {
  await server.close();
  await rm(directory, { recursive: true, force: true });
});
test("retired Pages entry preserves the workspace fragment without contacting GitHub", async ({
  page,
}) => {
  let direct = 0;
  page.on("request", (r) => {
    if (r.url().startsWith("https://api.github.com/")) direct++;
  });
  await page.route("https://autocraft.lapis.md/**", (route) =>
    route.fulfill({
      body: "<!doctype html><h1>Hosted Maintenance</h1>",
      contentType: "text/html",
    }),
  );
  await page.goto(
    server.url + "#inbox?repositories=lapismd%2Fdesign-core&kinds=workflow",
  );
  await expect(page).toHaveURL(
    "https://autocraft.lapis.md/#inbox?repositories=lapismd%2Fdesign-core&kinds=workflow",
  );
  expect(direct).toBe(0);
});
test("retires only the Maintenance registration, assets and saved token before migrating", async ({
  page,
}) => {
  await page.goto(server.url + "bootstrap.html");
  await page.evaluate(async () => {
    localStorage.setItem(
      "lapis-maintenance:session:v1",
      JSON.stringify({ token: "invented-retired-token" }),
    );
    localStorage.setItem("unrelated-preference", "keep");
    await (
      await caches.open("lapis-maintenance-assets-old")
    ).put("./index.html", new Response("Old public shell"));
    await (
      await caches.open("unrelated-cache")
    ).put("./keep", new Response("Keep"));
    await navigator.serviceWorker.register("./legacy-worker.js");
    await navigator.serviceWorker.ready;
  });
  await page.route("https://autocraft.lapis.md/**", (route) =>
    route.fulfill({ body: "Hosted Maintenance", contentType: "text/html" }),
  );
  await page.goto(server.url + "#operations");
  await expect(page).toHaveURL("https://autocraft.lapis.md/#operations");
  await page.goto(server.url + "bootstrap.html");
  const state = await page.evaluate(async () => ({
    token: localStorage.getItem("lapis-maintenance:session:v1"),
    preference: localStorage.getItem("unrelated-preference"),
    registrations: (await navigator.serviceWorker.getRegistrations()).map(
      (r) => r.scope,
    ),
    caches: await caches.keys(),
  }));
  expect(state).toEqual({
    token: null,
    preference: "keep",
    registrations: [],
    caches: ["unrelated-cache"],
  });
  for (const file of ["service-worker.js", "coi-serviceworker.js"]) {
    const response = await page.request.get(server.url + file);
    expect(response.ok()).toBe(true);
    expect(await response.text()).toContain("skipWaiting");
  }
});
test("retains an accessible migration link without JavaScript and serves no token app", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(server.url);
  await expect(
    page.getByRole("heading", { name: "Lapis Maintenance has moved" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open Maintenance", exact: true }),
  ).toHaveAttribute("href", "https://autocraft.lapis.md/");
  await expect(page.getByLabel("GitHub token", { exact: true })).toHaveCount(0);
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
  await context.close();
});
