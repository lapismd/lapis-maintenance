import { afterEach, expect, it } from "vitest";
import { DatabaseSync, backup } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AutomationStore } from "./automation-store";
import { defaultAutomationPolicy } from "../src/maintenance/automation/policy";

const folders: string[] = [];
afterEach(() =>
  folders.splice(0).forEach((p) => rmSync(p, { recursive: true })),
);
it("retains settings, audit and application in a separately restored SQLite backup", async () => {
  const folder = mkdtempSync(join(tmpdir(), "maintenance-policy-backup-"));
  folders.push(folder);
  const db = new DatabaseSync(join(folder, "mirror.sqlite")),
    store = new AutomationStore(db);
  store.save({
    expectedRevision: 0,
    repository: null,
    policy: { ...defaultAutomationPolicy(), autoMerge: false },
    actor: 42,
  });
  const policy = store.policy();
  store.observe({
    revision: policy.revision,
    digest: policy.digest,
    runId: "100",
    runAttempt: "1",
    sourceSha: "a".repeat(40),
    observedAt: new Date().toISOString(),
    repositories: [],
  });
  const destination = join(folder, "restored.sqlite");
  await backup(db, destination);
  db.close();
  const restored = new DatabaseSync(destination),
    copy = new AutomationStore(restored);
  expect(copy.policy()).toEqual(policy);
  expect(copy.application()?.revision).toBe(1);
  expect(
    restored.prepare("SELECT actor FROM maintenance_automation_audit").get()
      ?.actor,
  ).toBe(42);
  expect(Object.values(restored.prepare("PRAGMA quick_check").get()!)).toEqual([
    "ok",
  ]);
  restored.close();
});
it("persists shared defaults, overrides, inheritance and audit across a real reopen", () => {
  const folder = mkdtempSync(join(tmpdir(), "maintenance-policy-"));
  folders.push(folder);
  let db = new DatabaseSync(join(folder, "mirror.sqlite"));
  let store = new AutomationStore(db, () => 1000);
  expect(store.policy().revision).toBe(0);
  const paused = {
    ...defaultAutomationPolicy(),
    enabled: false,
    reason: "Review source setup",
  };
  store.save({
    expectedRevision: 0,
    repository: "lapismd/lapis-notes",
    policy: paused,
    actor: 42,
  });
  db.close();
  db = new DatabaseSync(join(folder, "mirror.sqlite"));
  store = new AutomationStore(db, () => 2000);
  expect(store.policy().document.overrides["lapismd/lapis-notes"]).toEqual(
    paused,
  );
  store.save({
    expectedRevision: 1,
    repository: null,
    policy: { ...defaultAutomationPolicy(), autoMerge: false },
    actor: 43,
  });
  store.save({
    expectedRevision: 2,
    repository: "lapismd/lapis-notes",
    policy: null,
    actor: 42,
  });
  expect(store.policy().document.overrides).toEqual({});
  expect(store.policy().document.defaults.autoMerge).toBe(false);
  expect(
    db
      .prepare(
        "SELECT revision,actor FROM maintenance_automation_audit ORDER BY revision",
      )
      .all(),
  ).toEqual([
    { revision: 1, actor: 42 },
    { revision: 2, actor: 43 },
    { revision: 3, actor: 42 },
  ]);
  db.close();
});
it("rejects stale saves atomically without changing the audit or revision", () => {
  const db = new DatabaseSync(":memory:");
  const a = new AutomationStore(db),
    b = new AutomationStore(db);
  a.save({
    expectedRevision: 0,
    repository: null,
    policy: { ...defaultAutomationPolicy(), autoMerge: false },
    actor: 42,
  });
  expect(() =>
    b.save({
      expectedRevision: 0,
      repository: null,
      policy: defaultAutomationPolicy(),
      actor: 43,
    }),
  ).toThrow(/changed/);
  expect(b.policy().revision).toBe(1);
  expect(
    db.prepare("SELECT count(*) n FROM maintenance_automation_audit").get()?.n,
  ).toBe(1);
  expect(() =>
    a.save({
      expectedRevision: 1,
      repository: null,
      policy: { ...defaultAutomationPolicy(), enabled: false },
      actor: 42,
    }),
  ).toThrow(/reason/);
  expect(a.policy().revision).toBe(1);
  db.close();
});
it("binds applied observations to the exact policy and rejects stale or corrupt policy", () => {
  const db = new DatabaseSync(":memory:");
  const store = new AutomationStore(db);
  const p = store.policy();
  const application = {
    revision: p.revision,
    digest: p.digest,
    runId: "100",
    runAttempt: "1",
    sourceSha: "a".repeat(40),
    observedAt: new Date().toISOString(),
    repositories: [],
  };
  store.observe(application);
  expect(store.application()).toEqual(application);
  expect(() =>
    store.observe({ ...application, digest: "b".repeat(64) }),
  ).toThrow(/changed/);
  store.save({
    expectedRevision: 0,
    repository: null,
    policy: { ...defaultAutomationPolicy(), autoMerge: false },
    actor: 42,
  });
  expect(() => store.observe(application)).toThrow(/changed/);
  db.prepare("UPDATE maintenance_automation_policy SET document=?").run(
    '{"defaults":{},"overrides":{}}',
  );
  expect(() => store.policy()).toThrow();
  db.close();
});
