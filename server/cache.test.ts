import { afterEach, expect, it } from "vitest";
import {
  openStore,
  repositoryNames,
  saveRepositories,
  syncHealth,
} from "./store";
import { SqliteCache, AccountCache } from "./cache";
import { discoverScope } from "./discovery";
import { GithubTransport } from "../src/github/transport";
import { MemoryResponseCache } from "../src/cache/response-cache";
const stores: ReturnType<typeof openStore>[] = [];
afterEach(() => {
  for (const db of stores.splice(0)) db.close();
});
function store() {
  const db = openStore(":memory:");
  stores.push(db);
  return db;
}
it("omits deprecated Deno repositories from retained and newly saved discovery", () => {
  const db = store();
  db.prepare("INSERT INTO maintenance_repositories VALUES (?,?)").run(
    "lapismd/ai-host",
    Date.now(),
  );
  expect(repositoryNames(db)).toEqual([]);
  saveRepositories(db, [
    "lapismd/lapis-ai",
    "lapismd/ai-controller",
    "lapismd/agent-redaction",
    "lapismd/lapis-terminal",
  ]);
  expect(repositoryNames(db)).toEqual([
    "lapismd/lapis-ai",
    "lapismd/lapis-terminal",
  ]);
});
it("atomically replaces a shared cache key when background resource reads finish together", async () => {
  const db = store(),
    cache = new SqliteCache(db, "account");
  await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      cache.put("shared-detail", {
        body: { revision: i },
        fetchedAt: Date.now(),
      }),
    ),
  );
  expect((await cache.get("shared-detail"))?.body).toEqual({ revision: 7 });
  expect(
    db
      .prepare(
        "SELECT count(*) AS n FROM maintenance_responses WHERE partition='account' AND key='shared-detail'",
      )
      .get()!.n,
  ).toBe(1);
});
it("shares only current provider-independent facts and isolates account authority", async () => {
  const db = store(),
    mirror = new SqliteCache(db, "mirror"),
    account = new AccountCache(db, "user", mirror);
  for (const key of [
    "json:/repos/lapismd/example/pulls?state=open",
    "json:/repos/lapismd/example",
    "json:/repos/lapismd/example/actions/runs/1/pending_deployments",
    "json:/repos/lapismd/example/graphql:query",
  ])
    await mirror.put(key, {
      body: { source: "mirror" },
      fetchedAt: Date.now(),
    });
  expect(
    (await account.get("json:/repos/lapismd/example/pulls?state=open"))?.body,
  ).toEqual({ source: "mirror" });
  expect(await account.get("json:/repos/lapismd/example")).toBeUndefined();
  expect(
    await account.get(
      "json:/repos/lapismd/example/actions/runs/1/pending_deployments",
    ),
  ).toBeUndefined();
  expect(
    await account.get("json:/repos/lapismd/example/graphql:query"),
  ).toBeUndefined();
  await mirror.put("json:/repos/lapismd/example/issues", {
    body: [],
    fetchedAt: Date.now() - 300001,
  });
  expect(
    await account.get("json:/repos/lapismd/example/issues"),
  ).toBeUndefined();
  await account.put("account-fact", {
    body: { private: true },
    fetchedAt: Date.now(),
  });
  expect(
    await new SqliteCache(db, "other-user").get("account-fact"),
  ).toBeUndefined();
});
it("retains the old scope on incomplete discovery and treats unobserved repositories as stale", async () => {
  const db = store();
  saveRepositories(db, ["lapismd/old"]);
  const signal = new AbortController().signal;
  const failing = new GithubTransport(
    "fixture",
    new MemoryResponseCache(),
    async () =>
      Response.json([], {
        headers: {
          link: '<https://api.github.com/orgs/lapismd/repos?type=all&per_page=100&page=2>; rel="next"',
        },
      }),
  );
  await expect(discoverScope(db, failing, signal)).rejects.toThrow();
  expect(repositoryNames(db)).toEqual(["lapismd/old"]);
  expect(syncHealth(db).fresh).toBe(false);
  failing.dispose();
  await failing.drain();
  const client = new GithubTransport(
    "fixture",
    new MemoryResponseCache(),
    async () =>
      Response.json([
        { full_name: "lapismd/.github" },
        { full_name: "lapismd/new" },
      ]),
  );
  await discoverScope(db, client, signal);
  expect(repositoryNames(db)).toEqual(["lapismd/.github", "lapismd/new"]);
  expect(syncHealth(db).fresh).toBe(false);
  client.dispose();
  await client.drain();
});
it("bounds persisted responses and removes expired records", async () => {
  const db = store(),
    cache = new SqliteCache(db, "fixture");
  await cache.put("oversized", {
    body: "x".repeat(1_048_576),
    fetchedAt: Date.now(),
  });
  expect(await cache.get("oversized")).toBeUndefined();
  for (let i = 0; i < 1010; i++)
    await cache.put("record-" + i, { body: i, fetchedAt: Date.now() });
  expect(
    Number(db.prepare("SELECT count(*) n FROM maintenance_responses").get()!.n),
  ).toBe(1000);
  db.exec("UPDATE maintenance_responses SET touched=0");
  cache.prune();
  expect(
    Number(db.prepare("SELECT count(*) n FROM maintenance_responses").get()!.n),
  ).toBe(0);
});
it("prefers newer shared facts, invalidates derived views and shares only the exact viewer-free inventory query", async () => {
  const { summaryQuery } = await import("../src/github/pull-summary-query");
  const db = store(),
    mirror = new SqliteCache(db, "mirror"),
    account = new AccountCache(db, "user", mirror);
  const key = "json:/repos/lapismd/example/pulls?state=open";
  const now = Date.now();
  await account.put(key, { body: ["old"], fetchedAt: now - 10_000 });
  await mirror.put(key, { body: ["new"], fetchedAt: now });
  expect((await account.get(key))?.body).toEqual(["new"]);
  const query = summaryQuery([{} as import("../src/github/models").GithubPull]);
  const graph = `json:/repos/lapismd/example/graphql:${JSON.stringify([query, { owner: "lapismd", name: "example", n0: 1 }])}`;
  await mirror.put(graph, { body: { checks: "shared" }, fetchedAt: now });
  expect((await account.get(graph))?.body).toEqual({ checks: "shared" });
  const jobs =
    "json:/repos/lapismd/example/actions/runs/7/attempts/2/jobs?per_page=100";
  await mirror.put(jobs, { body: { jobs: [{ id: 8 }] }, fetchedAt: now });
  expect((await account.get(jobs))?.body).toEqual({ jobs: [{ id: 8 }] });
  const unsafe = graph.replace("headRefOid", "viewerCanUpdate headRefOid");
  await mirror.put(unsafe, {
    body: { permissions: "mirror-only" },
    fetchedAt: now,
  });
  expect(await account.get(unsafe)).toBeUndefined();
  await account.put("maintenance-view:v1:fixture", {
    body: { derived: true },
    fetchedAt: now - 1,
  });
  db.prepare("INSERT INTO maintenance_sync VALUES (?,?,0)").run(
    "lapismd/example",
    now,
  );
  expect(await account.get("maintenance-view:v1:fixture")).toBeUndefined();
});
