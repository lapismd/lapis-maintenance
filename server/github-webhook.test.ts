import { createHmac } from "node:crypto";
import { afterEach, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore, saveRepositories } from "./store";
import { AuthStore } from "./auth-store";
import { createMaintenanceServer } from "./app";
import { SyncSchedule, RECONCILE_INTERVAL } from "./sync-schedule";
const cleanup: (() => void | Promise<void>)[] = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});
it("authenticates raw deliveries and durably deduplicates without provider calls", async () => {
  const db = openStore(":memory:"),
    auth = new AuthStore(
      ":memory:",
      "fixture-key-longer-than-thirty-two-characters",
    );
  cleanup.push(() => {
    auth.close();
    db.close();
  });
  saveRepositories(db, ["lapismd/example"]);
  let provider = 0;
  const secret = "fixture-webhook-secret";
  const app = createMaintenanceServer({
    db,
    auth,
    assets: "/nonexistent",
    backgroundSync: false,
    webhookSecret: secret,
    config: {
      origin: "https://fixture.example",
      clientId: "fixture",
      clientSecret: "fixture",
      login: "fixture",
      githubId: 9,
    },
    send: async () => {
      provider++;
      throw Error("No provider IO permitted");
    },
  });
  await new Promise<void>((resolve) =>
    app.server.listen(0, "127.0.0.1", resolve),
  );
  cleanup.push(() => app.close());
  const address = app.server.address();
  if (!address || typeof address === "string") throw Error();
  const url = `http://127.0.0.1:${address.port}/hooks/github`;
  const payload = JSON.stringify({
    repository: { full_name: "lapismd/example" },
    title: "Unicode ✓",
  });
  const headers = {
    "content-type": "application/json",
    "x-github-event": "push",
    "x-github-delivery": "delivery-1",
    "x-hub-signature-256":
      "sha256=" + createHmac("sha256", secret).update(payload).digest("hex"),
  };
  expect(
    (await fetch(url, { method: "POST", headers, body: payload + " " })).status,
  ).toBe(401);
  expect(
    (
      await fetch(url, {
        method: "POST",
        headers: { ...headers, "x-hub-signature-256": "" },
        body: payload,
      })
    ).status,
  ).toBe(400);
  expect(
    (await fetch(url, { method: "POST", headers, body: payload })).status,
  ).toBe(202);
  const duplicate = await fetch(url, {
    method: "POST",
    headers,
    body: payload,
  });
  expect(await duplicate.json()).toMatchObject({ duplicate: true });
  expect(new SyncSchedule(db).generation("lapismd/example")).toBe(1);
  for (const repository of [
    "lapismd/untracked",
    "lapismd/ai-host",
    "other/example",
  ]) {
    const body = JSON.stringify({ repository: { full_name: repository } });
    const result = await fetch(url, {
      method: "POST",
      headers: {
        ...headers,
        "x-github-delivery": repository.replaceAll("/", "-"),
        "x-hub-signature-256":
          "sha256=" + createHmac("sha256", secret).update(body).digest("hex"),
      },
      body,
    });
    expect(await result.json()).toMatchObject({ ignored: true });
  }
  const oversized = "x".repeat(2 * 1024 * 1024 + 1);
  expect(
    (await fetch(url, { method: "POST", headers, body: oversized })).status,
  ).toBe(413);
  expect(
    db.prepare("SELECT count(*) n FROM maintenance_refresh").get()!.n,
  ).toBe(1);
  expect(provider).toBe(0);
});
it("coalesces storms, preserves racing events and recovers schedules and quota cooldown after restart", () => {
  const directory = mkdtempSync(join(tmpdir(), "maintenance-webhook-"));
  cleanup.push(() => rmSync(directory, { recursive: true, force: true }));
  const file = join(directory, "mirror.sqlite");
  let now = Date.now();
  let db = openStore(file),
    schedule = new SyncSchedule(db, () => now);
  saveRepositories(db, ["lapismd/example", "lapismd/second"]);
  for (let i = 0; i < 20; i++)
    schedule.receive("delivery-" + i, "push", "lapismd/example");
  expect(schedule.due(["lapismd/example"])).toEqual([]);
  now += 2001;
  expect(schedule.due(["lapismd/example"])).toEqual(["lapismd/example"]);
  const generation = schedule.generation("lapismd/example");
  schedule.receive("racing-event", "check_run", "lapismd/example");
  db.prepare("INSERT INTO maintenance_sync VALUES (?,?,0)").run(
    "lapismd/example",
    now,
  );
  schedule.finish("lapismd/example", generation, true);
  now += 15001;
  expect(schedule.due(["lapismd/example"])).toEqual(["lapismd/example"]);
  const latest = schedule.generation("lapismd/example");
  schedule.finish("lapismd/example", latest, false, now + 3600_000);
  db.close();
  db = openStore(file);
  schedule = new SyncSchedule(db, () => now);
  cleanup.push(() => db.close());
  expect(schedule.receive("racing-event", "check_run", "lapismd/example")).toBe(
    false,
  );
  expect(schedule.due(["lapismd/example", "lapismd/second"])).toEqual([]);
  now += 3600_001;
  expect(schedule.due(["lapismd/example", "lapismd/second"])).toEqual([
    "lapismd/example",
    "lapismd/second",
  ]);
  db.prepare(
    "UPDATE maintenance_sync SET observed=?,failed=0 WHERE repository=?",
  ).run(now, "lapismd/example");
  schedule.finish("lapismd/example", latest, true);
  now += 15001;
  expect(schedule.due(["lapismd/example"])).toEqual([]);
  now += RECONCILE_INTERVAL;
  expect(schedule.due(["lapismd/example"])).toEqual(["lapismd/example"]);
});
it("retries incomplete retained observations immediately while retaining per-repository backoff", () => {
  const db = openStore(":memory:");
  const now = Date.now();
  try {
    db.prepare("INSERT INTO maintenance_sync VALUES (?,?,1)").run(
      "lapismd/example",
      now,
    );
    const schedule = new SyncSchedule(db, () => now);
    expect(schedule.due(["lapismd/example"])).toEqual(["lapismd/example"]);
    schedule.finish(
      "lapismd/example",
      schedule.generation("lapismd/example"),
      false,
    );
    expect(schedule.due(["lapismd/example"])).toEqual([]);
  } finally {
    db.close();
  }
});
