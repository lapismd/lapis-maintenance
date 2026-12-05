import { afterEach, expect, it } from "vitest";
import { AuthStore } from "./auth-store";
import { Authentication } from "./auth";
import { BackgroundSync } from "./background-sync";
import { openStore, saveRepositories } from "./store";
import { allRepositories } from "./read-request";
import { SYNC_INTERVAL } from "./synced-resources";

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
const cleanup: (() => void | Promise<void>)[] = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});
it("collects independently of UI reads, respects its cadence, and withdraws access on the next cycle", async () => {
  const db = openStore(":memory:"),
    auth = new AuthStore(
      ":memory:",
      "fixture-session-key-at-least-32-characters",
    );
  cleanup.push(() => {
    auth.close();
    db.close();
  });
  saveRepositories(db, ["lapismd/example"]);
  const cookie = auth.create(user, "fixture"),
    session = auth.session(cookie)!;
  let now = Date.now(),
    calls = 0,
    denied = false;
  const paths: string[] = [];
  const send: typeof fetch = async (input) => {
    calls++;
    const url = new URL(String(input));
    paths.push(url.pathname);
    if (url.pathname === "/user") return Response.json(user);
    if (url.pathname === "/repos/lapismd/example")
      return denied
        ? Response.json({}, { status: 404 })
        : Response.json({
            full_name: "lapismd/example",
            default_branch: "main",
            permissions: { push: true },
          });
    if (url.pathname.includes("/commits/"))
      return Response.json({ sha: "a".repeat(40) });
    if (url.pathname.endsWith("/actions/runs"))
      return Response.json({ workflow_runs: [] });
    if (
      url.pathname.endsWith("/pulls") ||
      url.pathname.endsWith("/issues") ||
      url.pathname.endsWith("/events")
    )
      return Response.json([]);
    throw Error("Unexpected background provider request: " + url.pathname);
  };
  const worker = new BackgroundSync(
    db,
    new Authentication(auth, config, send),
    send,
    () => now,
  );
  cleanup.push(() => worker.close());
  expect(
    worker.resources.read(session, { operation: "snapshot" }, allRepositories),
  ).toEqual({ pending: true });
  expect(calls).toBe(0);
  await worker.tick();
  expect(calls).toBeGreaterThan(3);
  expect(paths.some((path) => path.endsWith("/events"))).toBe(false);
  expect(worker.health()).toEqual({ accounts: 1, fresh: true });
  expect(
    worker.resources.read(session, { operation: "snapshot" }, allRepositories),
  ).toMatchObject({
    pending: false,
    value: {
      items: [],
      repositories: [{ repository: "lapismd/example", available: true }],
    },
  });
  const collected = calls;
  worker.resources.read(session, { operation: "snapshot" }, allRepositories);
  await worker.tick();
  expect(calls).toBe(collected);
  db.prepare("INSERT INTO maintenance_sync VALUES (?,?,0)").run(
    "lapismd/example",
    now + 1,
  );
  now += 5001;
  await worker.tick();
  expect(calls).toBe(collected);
  now += 55_000;
  await worker.tick();
  expect(calls).toBeGreaterThan(collected);
  now += SYNC_INTERVAL + 1;
  denied = true;
  await worker.tick();
  expect(worker.resources.allowed(session.partition).size).toBe(0);
  expect(worker.health().fresh).toBe(false);
  expect(
    worker.resources.read(session, { operation: "snapshot" }, allRepositories),
  ).toEqual({ pending: true });
});
it("aborts in-flight account collection on shutdown without publishing late private data", async () => {
  const db = openStore(":memory:"),
    auth = new AuthStore(
      ":memory:",
      "fixture-session-key-at-least-32-characters",
    );
  cleanup.push(() => {
    auth.close();
    db.close();
  });
  const cookie = auth.create(user, "fixture"),
    session = auth.session(cookie)!;
  let entered!: () => void;
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const send: typeof fetch = async (_input, init) => {
    entered();
    return new Promise((_resolve, reject) => {
      init!.signal!.addEventListener(
        "abort",
        () => reject(init!.signal!.reason),
        { once: true },
      );
    });
  };
  const worker = new BackgroundSync(
    db,
    new Authentication(auth, config, send),
    send,
  );
  worker.resources.authorize(session.partition, ["lapismd/example"]);
  worker.resources.publish(
    session.partition,
    { operation: "snapshot" },
    {
      items: [],
      repositories: [{ repository: "lapismd/example", available: true }],
      fetchedAt: new Date().toISOString(),
    },
  );
  const running = worker.tick();
  await started;
  await worker.close();
  await running;
  expect(worker.resources.fresh(session.partition)).toBe(true);
  expect(
    worker.resources.read(session, { operation: "snapshot" }, allRepositories),
  ).toMatchObject({
    value: {
      items: [],
      repositories: [{ repository: "lapismd/example", available: true }],
    },
  });
});
