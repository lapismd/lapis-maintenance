import { afterEach, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openStore } from "./store";
import {
  SyncedResources,
  AUTH_MAX_AGE,
  SYNC_INTERVAL,
} from "./synced-resources";
import {
  allRepositories,
  readKey,
  parseDisplayRead,
  type DisplayRead,
} from "./read-request";
import type { AuthSession } from "./auth-store";
import type { MaintenanceSnapshot } from "../src/maintenance/types";

const session: AuthSession = {
  id: "session",
  partition: "account",
  token: "fixture",
  csrf: "fixture",
  user: { id: 9, login: "fixture", name: null, avatar_url: "", html_url: "" },
};
const item = {
  id: "pr:lapismd/example:1",
  repository: "lapismd/example",
  title: "Stored PR",
  kind: "pull-request" as const,
  status: "failed" as const,
  category: "product" as const,
  target: { kind: "pull-request" as const, sha: "a".repeat(40) },
  updatedAt: "2026-12-03T00:00:00Z",
  url: "https://github.com/lapismd/example/pull/1",
  reasons: [],
  actions: [{ kind: "comment" as const, label: "Comment", available: true }],
};
const snapshot: MaintenanceSnapshot = {
  items: [item],
  repositories: [{ repository: item.repository, available: true }],
  fetchedAt: "2026-12-03T00:00:00Z",
};
const snapshotRead: DisplayRead = { operation: "snapshot" };
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const close of cleanup.splice(0).reverse()) close();
});
it("retains immutable observations across restart, separates accounts and fails closed on expired authorization", () => {
  const directory = mkdtempSync(join(tmpdir(), "maintenance-synced-"));
  cleanup.push(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, "mirror.sqlite");
  let now = Date.now(),
    db = openStore(path),
    store = new SyncedResources(db, () => now);
  store.authorize(session.partition, [item.repository]);
  store.publish(session.partition, snapshotRead, snapshot);
  db.close();
  db = openStore(path);
  cleanup.push(() => db.close());
  store = new SyncedResources(db, () => now);
  expect(store.read(session, snapshotRead, allRepositories)).toMatchObject({
    pending: false,
    value: { items: [{ title: "Stored PR" }], fetchedAt: snapshot.fetchedAt },
  });
  expect(
    store.read(
      { ...session, partition: "different-account" },
      snapshotRead,
      allRepositories,
    ),
  ).toEqual({ pending: true });
  now += SYNC_INTERVAL * 2 + 1;
  expect(store.read(session, snapshotRead, allRepositories)).toMatchObject({
    value: {
      fetchedAt: snapshot.fetchedAt,
      repositories: [
        { available: false, reason: expect.stringContaining("stale") },
      ],
      items: [{ actions: [{ available: false }] }],
    },
  });
  now += AUTH_MAX_AGE;
  expect(store.read(session, snapshotRead, allRepositories)).toEqual({
    pending: true,
  });
});
it("clears aggregate data on access loss and retires detail authority when a target changes", () => {
  const db = openStore(":memory:");
  cleanup.push(() => db.close());
  const store = new SyncedResources(db);
  store.authorize(session.partition, [item.repository]);
  store.publish(session.partition, snapshotRead, snapshot);
  const detail: DisplayRead = { operation: "details", id: item.id };
  store.publish(session.partition, detail, {
    item,
    description: "Old head",
    checks: [],
  });
  store.publish(session.partition, snapshotRead, {
    ...snapshot,
    items: [{ ...item, target: { ...item.target, sha: "b".repeat(40) } }],
  });
  expect(store.read(session, detail, allRepositories)).toEqual({
    pending: true,
  });
  store.authorize(session.partition, []);
  expect(
    db.prepare("SELECT count(*) AS n FROM maintenance_display").get()!.n,
  ).toBe(0);
  expect(store.read(session, snapshotRead, allRepositories)).toEqual({
    pending: true,
  });
});
it("disables stale review and deployment authority and never masks failed collection as a fresh result", () => {
  const db = openStore(":memory:");
  cleanup.push(() => db.close());
  const store = new SyncedResources(db);
  store.authorize(session.partition, [item.repository]);
  const overview: DisplayRead = {
    operation: "review",
    id: item.id,
    resource: "overview",
  };
  store.publish(session.partition, overview, {
    canReview: true,
    canMerge: true,
    actions: item.actions,
  });
  store.fail(session.partition, overview);
  expect(store.read(session, overview, allRepositories)).toMatchObject({
    value: {
      canReview: false,
      canMerge: false,
      actions: [{ available: false }],
    },
  });
  const approvals: DisplayRead = {
    operation: "review",
    id: item.id,
    resource: "approvals",
  };
  store.publish(session.partition, approvals, [
    { kind: "environment", state: "ready", permission: "allowed" },
  ]);
  store.fail(session.partition, approvals);
  expect(store.read(session, approvals, allRepositories)).toMatchObject({
    value: [
      { state: "checking", reason: expect.stringContaining("synchronization") },
    ],
  });
  const missing: DisplayRead = { operation: "details", id: item.id };
  store.fail(session.partition, missing);
  expect(() => store.read(session, missing, allRepositories)).toThrow(
    "could not collect",
  );
});
it("bounds persisted subscriptions and rejects malformed provider identities before registration", () => {
  const db = openStore(":memory:");
  cleanup.push(() => db.close());
  const store = new SyncedResources(db);
  for (let i = 0; i < 530; i++)
    store.register(session.partition, {
      operation: "details",
      id: `pr:lapismd/example:${i + 1}`,
    });
  expect(
    db.prepare("SELECT count(*) AS n FROM maintenance_display").get()!.n,
  ).toBe(512);
  expect(() =>
    parseDisplayRead(
      {
        operation: "details",
        selection: allRepositories,
        id: "pr:lapismd/example:../user",
      },
      db,
    ),
  ).toThrow("identity");
});
it("does not keep dormant or denied subscriptions in the urgent collection loop", () => {
  const db = openStore(":memory:");
  let now = Date.now();
  const resources = new SyncedResources(db, () => now),
    read: DisplayRead = { operation: "details", id: "pr:lapismd/example:1" };
  try {
    resources.register(session.partition, read);
    expect(resources.uncollected(session.partition)).toBe(true);
    now += 900_001;
    expect(resources.uncollected(session.partition)).toBe(false);
    expect(resources.pending(session.partition)).toEqual([]);
    resources.register(session.partition, read);
    expect(resources.uncollected(session.partition)).toBe(true);
    resources.fail(session.partition, read);
    expect(resources.uncollected(session.partition)).toBe(false);
  } finally {
    db.close();
  }
});
it("migrates old prefetched resources without subscribing them and retains observations until an actual browser read", () => {
  const db = openStore(":memory:");
  const now = Date.now(),
    read: DisplayRead = { operation: "details", id: "pr:lapismd/example:1" };
  db.exec(
    `CREATE TABLE maintenance_display (partition TEXT NOT NULL,key TEXT NOT NULL,request TEXT NOT NULL,value TEXT,observed INTEGER NOT NULL DEFAULT 0,failed INTEGER NOT NULL DEFAULT 0,touched INTEGER NOT NULL,PRIMARY KEY(partition,key))`,
  );
  db.prepare("INSERT INTO maintenance_display VALUES (?,?,?,?,?,?,?)").run(
    session.partition,
    readKey(read),
    JSON.stringify(read),
    JSON.stringify({ retained: true }),
    now - 300_000,
    0,
    now,
  );
  try {
    const resources = new SyncedResources(db, () => now);
    expect(resources.pending(session.partition)).toEqual([]);
    expect(
      db
        .prepare("SELECT value,requested FROM maintenance_display WHERE key=?")
        .get(readKey(read)),
    ).toMatchObject({
      value: JSON.stringify({ retained: true }),
      requested: 0,
    });
    resources.register(session.partition, read);
    expect(resources.pending(session.partition)).toEqual([read]);
    resources.publish(session.partition, read, { retained: "current" });
    const later = new SyncedResources(db, () => now + 900_001);
    expect(later.pending(session.partition)).toEqual([]);
  } finally {
    db.close();
  }
});
