import { test, expect, type Page } from "playwright/test";
import {
  cp,
  mkdtemp,
  readFile,
  writeFile,
  rm,
  symlink,
  unlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "node:http";
import { buildPwa } from "../scripts/pwa-build.mjs";
import { overviewOf } from "../src/github/review-mapping";
let app: { server: Server; close(): Promise<void> },
  url: string,
  directory: string,
  closeStores: () => void;
async function ready(page: Page) {
  await page.goto(url + "#inbox");
  await expect(
    page.getByRole("heading", { name: "Lapis Maintenance" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign in with GitHub" }),
  ).toBeVisible();
  await expect.poll(() => page.evaluate(() => crossOriginIsolated)).toBe(true);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}
test.beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "maintenance-hosted-pwa-"));
  await cp("dist-hosted", join(directory, "a"), { recursive: true });
  await cp("dist-hosted", join(directory, "b"), { recursive: true });
  const index = join(directory, "b/index.html");
  await writeFile(
    index,
    (await readFile(index, "utf8")).replace(
      "</head>",
      '<meta name="test-version" content="b"></head>',
    ),
  );
  await buildPwa(join(directory, "b"), "/");
  await symlink(join(directory, "a"), join(directory, "current"));
  const modulePath = "../dist-server/app.mjs";
  const { createMaintenanceServer, AuthStore, openStore } = await import(
    modulePath
  );
  const db = openStore(":memory:"),
    auth = new AuthStore(
      ":memory:",
      "fixture-hosted-session-key-longer-than-32-characters",
    );
  closeStores = () => {
    auth.close();
    db.close();
  };
  app = createMaintenanceServer({
    db,
    auth,
    assets: join(directory, "current"),
    config: {
      origin: "https://fixture.example",
      clientId: "fixture",
      clientSecret: "fixture",
      login: "fixture",
      githubId: 9,
    },
    send: async () => {
      throw Error("Hosted PWA tests never contact GitHub.");
    },
  });
  await new Promise<void>((resolve) =>
    app.server.listen(0, "127.0.0.1", resolve),
  );
  const address = app.server.address();
  if (!address || typeof address === "string") throw Error();
  url = `http://127.0.0.1:${address.port}/`;
});
test.afterAll(async () => {
  await app?.close();
  closeStores?.();
  await rm(directory, { recursive: true, force: true });
});
test.beforeEach(async () => {
  await unlink(join(directory, "current"));
  await symlink(join(directory, "a"), join(directory, "current"));
});
test("root deployment is installable and exposes only GitHub login", async ({
  page,
}) => {
  let direct = 0;
  page.on("request", (r) => {
    if (r.url().startsWith("https://api.github.com")) direct++;
  });
  await ready(page);
  expect(direct).toBe(0);
  await expect(page.getByLabel("GitHub token", { exact: true })).toHaveCount(0);
  const manifestURL = new URL(
    (await page.locator('link[rel="manifest"]').getAttribute("href"))!,
    url,
  );
  const response = await page.request.get(manifestURL.href),
    manifest = await response.json();
  expect(new URL(manifest.scope, manifestURL).pathname).toBe("/");
  expect(new URL(manifest.start_url, manifestURL).pathname).toBe("/");
  expect(manifest.display).toBe("standalone");
  expect(
    manifest.icons.some(
      (icon: { purpose: string }) => icon.purpose === "maskable",
    ),
  ).toBe(true);
  for (const icon of manifest.icons) {
    const dimensions = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, new URL(icon.src, manifestURL).href);
    expect(dimensions).toBe(icon.sizes);
  }
  for (const size of [32, 48])
    expect(
      (
        await page.request.get(new URL(`icons/favicon-${size}.png`, url).href)
      ).ok(),
    ).toBe(true);
  const cdp = await page.context().newCDPSession(page);
  await expect
    .poll(
      async () =>
        (await cdp.send("Page.getInstallabilityErrors")).installabilityErrors,
    )
    .toEqual([]);
});
test("cold offline reload and private route exclusions retain the existing PWA boundary", async ({
  page,
  context,
}) => {
  await ready(page);
  await page.evaluate(async () => {
    await fetch("/api/session");
    await fetch("/auth/not-found");
    await fetch("/manifest.webmanifest?private=fixture");
  });
  const entries = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys())
        urls.push(request.url);
    return urls;
  });
  expect(entries.length).toBeGreaterThan(5);
  expect(
    entries.every(
      (value) =>
        !value.includes("/api/") &&
        !value.includes("/auth/") &&
        !value.includes("?"),
    ),
  ).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "You’re offline" }),
  ).toBeVisible();
  await context.setOffline(false);
  await expect(
    page.getByRole("button", { name: "Sign in with GitHub" }),
  ).toBeVisible();
});
test("updates wait for explicit activation and preserve the current navigation", async ({
  page,
}) => {
  await ready(page);
  await expect(
    page.getByRole("button", { name: "Update", exact: true }),
  ).toHaveCount(0);
  await page.evaluate(() => {
    location.hash = "#inbox?q=retained";
  });
  await unlink(join(directory, "current"));
  await symlink(join(directory, "b"), join(directory, "current"));
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update();
  });
  await expect(
    page.getByRole("button", { name: "Update", exact: true }),
  ).toBeVisible();
  await expect(page.locator('meta[name="test-version"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Update", exact: true }).click();
  await expect(page.locator('meta[name="test-version"]')).toHaveAttribute(
    "content",
    "b",
  );
  expect(new URL(page.url()).hash).toBe("#inbox?q=retained");
});
test("cold authenticated startup uses Maintenance’s current inbox and explicit action controls", async ({
  page,
}) => {
  const user = {
    id: 9,
    login: "fixture",
    name: "Fixture maintainer",
    avatar_url: "",
    html_url: "https://github.com/fixture",
  };
  const item = {
    id: "run:lapismd/example:3",
    repository: "lapismd/example",
    title: "Hosted workflow failure",
    kind: "workflow",
    status: "failed",
    category: "product",
    updatedAt: new Date().toISOString(),
    url: "https://github.com/lapismd/example/actions/runs/3",
    reasons: [],
    target: { kind: "workflow", sha: "a".repeat(40), runId: 3, attempt: 1 },
    actions: [
      {
        kind: "rerun-failed",
        label: "Rerun fixture workflow",
        available: true,
      },
    ],
  };
  const snapshot = {
    items: [item],
    repositories: [
      {
        repository: "lapismd/example",
        available: true,
        inventory: { pullRequests: true, workflows: true },
      },
    ],
    fetchedAt: new Date().toISOString(),
  };
  const commands: unknown[] = [];
  await page.route("**/api/session", (route) =>
    route.fulfill({
      json: {
        user,
        csrf: "fixture-csrf",
        partition: "fixture-account",
        repositories: [{ repository: "lapismd/example" }],
      },
    }),
  );
  await page.route("**/api/maintenance", async (route) => {
    const body = route.request().postDataJSON();
    let json: unknown = snapshot;
    if (body.operation === "command") {
      commands.push(body.command);
      json = { status: "accepted", message: "Fixture rerun accepted" };
    }
    if (body.operation === "details")
      json = { item, description: "Fixture details", checks: [] };
    if (body.operation === "review") {
      json =
        body.resource === "overview"
          ? overviewOf({
              item: item as import("../src/maintenance/types").MaintenanceItem,
              description: "Fixture details",
              checks: [],
            })
          : body.resource === "activity"
            ? { items: [] }
            : [];
    }
    if (body.operation === "report")
      json = { state: "unavailable", reason: "Fixture report unavailable" };
    await route.fulfill({ json });
  });
  await page.goto(url + "#inbox");
  await expect(
    page.getByText("Hosted workflow failure", { exact: true }).first(),
  ).toBeVisible();
  expect(commands).toHaveLength(0);
  await expect(page.getByText("AutoCraft agent queue")).toHaveCount(0);
  await page
    .getByText("Hosted workflow failure", { exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Rerun fixture workflow", exact: true })
    .first()
    .click();
  await expect.poll(() => commands.length).toBe(1);
  expect(commands[0]).toMatchObject({
    repository: "lapismd/example",
    target: item.target,
    kind: "rerun-failed",
  });
});
