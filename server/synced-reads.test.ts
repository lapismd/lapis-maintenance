import { afterEach, expect, it } from "vitest";
import { AuthStore } from "./auth-store";
import { openStore, saveRepositories } from "./store";
import { createMaintenanceServer } from "./app";
import { SyncedResources } from "./synced-resources";
import { allRepositories } from "./read-request";

const user = {
  id: 9,
  login: "fixture",
  name: null,
  avatar_url: "",
  html_url: "",
};
const config = {
  origin: "https://fixture.example",
  clientId: "fixture",
  clientSecret: "fixture",
  login: user.login,
  githubId: user.id,
};
const cleanup: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});
it("never contacts GitHub from session bootstrap or display reads, including forced cache misses", async () => {
  const db = openStore(":memory:"),
    auth = new AuthStore(
      ":memory:",
      "fixture-session-key-with-at-least-32-characters",
    );
  cleanup.push(() => {
    auth.close();
    db.close();
  });
  saveRepositories(db, ["lapismd/example", "lapismd/other"]);
  const cookie = auth.create(user, "fixture-token"),
    session = auth.session(cookie)!;
  let outbound = 0;
  const app = createMaintenanceServer({
    db,
    auth,
    config,
    assets: "/nonexistent",
    backgroundSync: false,
    send: async () => {
      outbound++;
      throw Error("Display request reached GitHub");
    },
  });
  await new Promise<void>((resolve) =>
    app.server.listen(0, "127.0.0.1", resolve),
  );
  cleanup.push(() => app.close());
  const address = app.server.address();
  if (!address || typeof address === "string") throw Error();
  const root = `http://127.0.0.1:${address.port}`;
  const headers = {
    cookie: `__Host-maintenance_session=${cookie}`,
    origin: config.origin,
    "x-csrf-token": session.csrf,
    "content-type": "application/json",
  };
  await fetch(root + "/api/session", { headers });
  const pending = await fetch(root + "/api/maintenance", {
    method: "POST",
    headers: { ...headers, "x-maintenance-client": "2" },
    body: JSON.stringify({ operation: "snapshot", selection: allRepositories }),
  });
  expect(pending.status).toBe(202);
  expect(await pending.json()).toMatchObject({ pending: true });
  const legacy = await fetch(root + "/api/maintenance", {
    method: "POST",
    headers,
    body: JSON.stringify({ operation: "snapshot", selection: allRepositories }),
  });
  expect(legacy.status).toBe(503);
  expect(await legacy.json()).toMatchObject({
    error: expect.stringContaining("synchronization"),
  });
  for (const input of [
    { operation: "snapshot", force: true },
    { operation: "refresh", repository: "lapismd/example" },
    { operation: "details", id: "pr:lapismd/example:1", fresh: true },
    {
      operation: "review",
      id: "pr:lapismd/example:1",
      resource: "checks",
      force: true,
    },
    {
      operation: "activity",
      query: { search: "", repositories: [], statuses: [], kinds: [] },
      force: true,
    },
    { operation: "report", force: true },
    { operation: "dispatch-discover", repository: "lapismd/example" },
    {
      operation: "dispatch-target",
      repository: "lapismd/example",
      workflow: { id: 1, path: ".github/workflows/ci.yml" },
      ref: { ref: "refs/heads/main", sha: "a".repeat(40) },
    },
  ])
    await fetch(root + "/api/maintenance", {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...input,
        selection: { additions: [], exclusions: [] },
      }),
    });
  expect(outbound).toBe(0);
  const resources = new SyncedResources(db);
  resources.authorize(session.partition, ["lapismd/example", "lapismd/other"]);
  const snapshot = {
    items: [],
    repositories: [
      { repository: "lapismd/example", available: true },
      { repository: "lapismd/other", available: true },
    ],
    fetchedAt: new Date().toISOString(),
  };
  resources.publish(session.partition, { operation: "snapshot" }, snapshot);
  const warm = await fetch(root + "/api/maintenance", {
    method: "POST",
    headers,
    body: JSON.stringify({
      operation: "snapshot",
      force: true,
      selection: allRepositories,
    }),
  });
  expect(warm.status).toBe(200);
  expect(await warm.json()).toEqual(snapshot);
  const hidden = await fetch(root + "/api/maintenance", {
    method: "POST",
    headers,
    body: JSON.stringify({
      operation: "snapshot",
      force: true,
      selection: { additions: [], exclusions: ["lapismd/example"] },
    }),
  });
  expect((await hidden.json()).repositories).toEqual([
    { repository: "lapismd/other", available: true },
  ]);
  const refreshed = await fetch(root + "/api/maintenance", {
    method: "POST",
    headers,
    body: JSON.stringify({
      operation: "refresh",
      repository: "lapismd/example",
      selection: allRepositories,
    }),
  });
  expect((await refreshed.json()).repositories).toEqual([
    { repository: "lapismd/example", available: true },
  ]);
  expect(outbound).toBe(0);
});
