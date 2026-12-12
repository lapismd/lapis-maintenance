import { afterEach, expect, it } from "vitest";
import { openStore } from "./store";
import { SyncedResources } from "./synced-resources";
import { allRepositories } from "./read-request";
import type { AuthSession } from "./auth-store";
import type {
  MaintenanceDetail,
  MaintenanceSnapshot,
} from "../src/maintenance/types";
import { overviewOf } from "../src/github/review-mapping";

const session = { partition: "account" } as AuthSession;
const databases: ReturnType<typeof openStore>[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});
function card(repository: string, attempt = 1): MaintenanceDetail {
  return {
    item: {
      id: `run:${repository}:1`,
      repository,
      title: "CI",
      url: "https://github.com/",
      kind: "workflow",
      category: "product",
      status: "failed",
      updatedAt: new Date().toISOString(),
      target: { kind: "workflow", runId: 1, attempt, sha: "a".repeat(40) },
      actions: [],
      reasons: [],
    },
    description: "CI",
    checks: [{ id: "1", name: "Build", state: "failed" }],
  };
}
function fixture() {
  const db = openStore(":memory:");
  databases.push(db);
  let now = Date.now();
  const resources = new SyncedResources(db, () => now);
  const a = card("lapismd/a"),
    b = card("lapismd/b");
  const snapshot: MaintenanceSnapshot = {
    items: [a.item, b.item],
    details: [a, b],
    repositories: [
      { repository: a.item.repository, available: true },
      { repository: b.item.repository, available: true },
    ],
    fetchedAt: new Date(now).toISOString(),
  };
  resources.authorize(session.partition, [
    a.item.repository,
    b.item.repository,
  ]);
  return {
    db,
    resources,
    a,
    b,
    snapshot,
    advance: (ms: number) => {
      now += ms;
    },
  };
}
it("filters embedded card details with account authorization and repository selection", () => {
  const f = fixture();
  f.resources.publish(session.partition, { operation: "snapshot" }, f.snapshot);
  const selected = f.resources.read(
    session,
    { operation: "snapshot" },
    { additions: [], exclusions: [f.b.item.repository] },
  );
  expect(selected).toMatchObject({
    value: { details: [{ item: { id: f.a.item.id } }] },
  });
  expect(
    (selected as { value: MaintenanceSnapshot }).value.details,
  ).toHaveLength(1);
  f.resources.authorize(session.partition, [f.a.item.repository]);
  f.resources.publish(session.partition, { operation: "snapshot" }, f.snapshot);
  expect(() =>
    f.resources.read(
      session,
      { operation: "review", id: f.b.item.id, resource: "checks" },
      allRepositories,
    ),
  ).toThrow(/authorization/);
  expect(
    (
      f.resources.read(session, { operation: "snapshot" }, allRepositories) as {
        value: MaintenanceSnapshot;
      }
    ).value.details,
  ).toHaveLength(1);
});
it("never serves old-attempt checks under a replacement card with the same SHA", () => {
  const f = fixture(),
    next = card(f.a.item.repository, 2);
  f.resources.publish(
    session.partition,
    { operation: "snapshot" },
    { ...f.snapshot, items: [next.item], details: [f.a] },
  );
  expect(
    f.resources.read(
      session,
      { operation: "review", id: next.item.id, resource: "checks" },
      allRepositories,
    ),
  ).toEqual({ pending: true });
  expect(f.resources.fresh(session.partition)).toBe(false);
});
it("keeps stale checks visible and disables embedded review authority", () => {
  const f = fixture();
  f.a.reviewOverview = { ...overviewOf(f.a), canReview: true, canMerge: true };
  f.resources.publish(session.partition, { operation: "snapshot" }, f.snapshot);
  f.advance(240_001);
  const overview = f.resources.read(
    session,
    { operation: "review", id: f.a.item.id, resource: "overview" },
    allRepositories,
  );
  expect(overview).toMatchObject({
    pending: false,
    value: { canReview: false, canMerge: false },
  });
  expect(
    f.resources.read(
      session,
      { operation: "review", id: f.a.item.id, resource: "checks" },
      allRepositories,
    ),
  ).toMatchObject({
    pending: false,
    value: [{ name: "Build", state: "failed" }],
  });
});
it("retires finished targets and their subscriptions instead of scheduling failed resource reads", () => {
  const f = fixture();
  f.resources.publish(session.partition, { operation: "snapshot" }, f.snapshot);
  const read = {
    operation: "review" as const,
    id: f.a.item.id,
    resource: "activity" as const,
  };
  f.resources.register(session.partition, read);
  f.resources.publish(session.partition, read, { items: [] });
  f.resources.publish(
    session.partition,
    { operation: "snapshot" },
    {
      ...f.snapshot,
      items: [],
      details: [],
      repositories: f.snapshot.repositories.map((r) => ({
        ...r,
        inventory: { pullRequests: true, workflows: true },
      })),
    },
  );
  expect(() => f.resources.read(session, read, allRepositories)).toThrow(
    /attention queue/,
  );
  expect(f.resources.pending(session.partition)).not.toContainEqual(read);
});
