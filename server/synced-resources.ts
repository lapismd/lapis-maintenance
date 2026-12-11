import { staleResource } from "./sync-presentation";
import type { DatabaseSync } from "node:sqlite";
import type { AuthSession } from "./auth-store";
import type { MaintenanceSnapshot } from "../src/maintenance/types";
import type { RepositorySelection } from "../src/github/models";
import { HttpError } from "./http";
import { readKey, readRepositories, type DisplayRead } from "./read-request";
import { targetKey } from "../src/maintenance/types";
import { snapshotCard } from "./snapshot-cards";
import { matchingDetails } from "../src/maintenance/snapshot-details";

export const AUTH_MAX_AGE = 300_000,
  SYNC_INTERVAL = 120_000;
const RETENTION = 86_400_000,
  MAX_BYTES = 32 * 1024 * 1024;
export class SyncedResources {
  constructor(
    private db: DatabaseSync,
    private now = Date.now,
  ) {
    db.exec(`CREATE TABLE IF NOT EXISTS maintenance_access (
      partition TEXT NOT NULL,repository TEXT NOT NULL,observed INTEGER NOT NULL,
      PRIMARY KEY(partition,repository));
      CREATE TABLE IF NOT EXISTS maintenance_display (
      partition TEXT NOT NULL,key TEXT NOT NULL,request TEXT NOT NULL,value TEXT,
      observed INTEGER NOT NULL DEFAULT 0,failed INTEGER NOT NULL DEFAULT 0,
      touched INTEGER NOT NULL,PRIMARY KEY(partition,key));`);
    if (
      !db
        .prepare("PRAGMA table_info(maintenance_display)")
        .all()
        .some((row) => row.name === "requested")
    )
      db.exec(
        "ALTER TABLE maintenance_display ADD COLUMN requested INTEGER NOT NULL DEFAULT 0",
      );
  }
  allowed(partition: string) {
    return new Set(
      (
        this.db
          .prepare(
            "SELECT repository FROM maintenance_access WHERE partition=? AND observed>? AND observed<=?",
          )
          .all(partition, this.now() - AUTH_MAX_AGE, this.now() + 60_000) as {
          repository: string;
        }[]
      ).map((r) => r.repository),
    );
  }
  authorize(partition: string, repositories: string[]) {
    const previous = this.db
      .prepare("SELECT repository FROM maintenance_access WHERE partition=?")
      .all(partition)
      .map((row) => String(row.repository));
    this.db
      .prepare("DELETE FROM maintenance_access WHERE partition=?")
      .run(partition);
    const insert = this.db.prepare(
      "INSERT INTO maintenance_access VALUES (?,?,?)",
    );
    for (const repository of repositories)
      insert.run(partition, repository, this.now());
    if (previous.some((r) => !repositories.includes(r))) {
      // An aggregate resource may contain facts from several repositories.
      this.db
        .prepare("DELETE FROM maintenance_display WHERE partition=?")
        .run(partition);
    }
  }
  register(partition: string, read: DisplayRead, touch = true) {
    this.db
      .prepare(
        `INSERT INTO maintenance_display(partition,key,request,touched,requested) VALUES (?,?,?,?,?)
      ON CONFLICT(partition,key) DO UPDATE SET touched=CASE WHEN ? THEN excluded.touched ELSE maintenance_display.touched END,
      requested=MAX(maintenance_display.requested,excluded.requested)`,
      )
      .run(
        partition,
        readKey(read),
        JSON.stringify(read),
        this.now(),
        touch ? this.now() : 0,
        touch ? 1 : 0,
      );
    this.prune();
  }
  uncollected(partition: string) {
    return !!this.db
      .prepare(
        "SELECT 1 FROM maintenance_display WHERE partition=? AND requested>? AND observed=0 AND failed=0 LIMIT 1",
      )
      .get(partition, this.now() - 900_000);
  }
  pending(partition: string) {
    return this.db
      .prepare(
        "SELECT request FROM maintenance_display WHERE partition=? AND requested>? AND (observed=0 OR observed<? OR failed=1) ORDER BY observed,requested DESC LIMIT 256",
      )
      .all(partition, this.now() - 900_000, this.now() - SYNC_INTERVAL)
      .map((r) => JSON.parse(String(r.request)) as DisplayRead);
  }
  publish(partition: string, read: DisplayRead, value: unknown) {
    const text = JSON.stringify(value);
    if (Buffer.byteLength(text) > 2 * 1024 * 1024)
      throw new Error("Synchronized resource exceeds its size budget.");
    if (read.operation === "snapshot")
      this.retireChangedTargets(partition, value as MaintenanceSnapshot);
    this.register(partition, read, false);
    this.db
      .prepare(
        "UPDATE maintenance_display SET value=?,observed=?,failed=0 WHERE partition=? AND key=?",
      )
      .run(text, this.now(), partition, readKey(read));
    this.prune();
  }
  private retireChangedTargets(
    partition: string,
    snapshot: MaintenanceSnapshot,
  ) {
    const previous = this.db
      .prepare(
        "SELECT value FROM maintenance_display WHERE partition=? AND key=?",
      )
      .get(partition, readKey({ operation: "snapshot" }));
    if (!previous?.value) return;
    const targets = new Map(
      snapshot.items.map((item) => [item.id, targetKey(item.target)]),
    );
    const changed = new Set(
      (JSON.parse(String(previous.value)) as MaintenanceSnapshot).items
        .filter((item) => targets.get(item.id) !== targetKey(item.target))
        .map((item) => item.id),
    );
    for (const row of this.db
      .prepare("SELECT key,request FROM maintenance_display WHERE partition=?")
      .all(partition)) {
      const request = JSON.parse(String(row.request)) as DisplayRead;
      if ("id" in request && changed.has(request.id))
        this.db
          .prepare(
            "UPDATE maintenance_display SET value=NULL,observed=0,failed=0 WHERE partition=? AND key=?",
          )
          .run(partition, row.key);
    }
  }
  fail(partition: string, read: DisplayRead) {
    this.register(partition, read, false);
    this.db
      .prepare(
        "UPDATE maintenance_display SET failed=1 WHERE partition=? AND key=?",
      )
      .run(partition, readKey(read));
  }
  invalidate(partition: string) {
    this.db
      .prepare("UPDATE maintenance_display SET failed=1 WHERE partition=?")
      .run(partition);
  }
  fresh(partition: string) {
    const row = this.db
      .prepare(
        "SELECT value,observed,failed FROM maintenance_display WHERE partition=? AND key=?",
      )
      .get(partition, readKey({ operation: "snapshot" }));
    if (
      !row?.value ||
      row.failed ||
      this.now() - Number(row.observed) >= AUTH_MAX_AGE
    )
      return false;
    const allowed = this.allowed(partition);
    const snapshot = JSON.parse(String(row.value)) as MaintenanceSnapshot;
    const repositories = snapshot.repositories.filter((r) =>
      allowed.has(r.repository),
    );
    const visible = {
      ...snapshot,
      items: snapshot.items.filter((item) => allowed.has(item.repository)),
    };
    return (
      allowed.size > 0 &&
      repositories.length === allowed.size &&
      matchingDetails(visible).length === visible.items.length &&
      repositories.every((r) => r.available && !r.loading)
    );
  }
  clear(partition: string) {
    this.db
      .prepare("DELETE FROM maintenance_display WHERE partition=?")
      .run(partition);
    this.db
      .prepare("DELETE FROM maintenance_access WHERE partition=?")
      .run(partition);
  }
  read(
    session: AuthSession,
    read: DisplayRead,
    selection: RepositorySelection,
  ) {
    const allowed = this.allowed(session.partition);
    const prepared = snapshotCard(this.db, session.partition, read);
    if (!prepared) this.register(session.partition, read);
    if (!allowed.size) return { pending: true as const };
    for (const repo of readRepositories(read))
      if (!allowed.has(repo))
        throw new HttpError(
          503,
          "Repository authorization is unavailable in the synchronized data. Wait for background sync.",
        );
    const row =
      prepared ??
      this.db
        .prepare(
          "SELECT value,observed,failed FROM maintenance_display WHERE partition=? AND key=?",
        )
        .get(session.partition, readKey(read));
    if (!row?.value) {
      if (row?.failed)
        throw new HttpError(
          503,
          "Background synchronization could not collect this resource. Retry after the next sync.",
        );
      return { pending: true as const };
    }
    const stale =
      Boolean(row.failed) ||
      this.now() - Number(row.observed) >= SYNC_INTERVAL * 2;
    const value = JSON.parse(String(row.value));
    if (stale && read.operation === "dispatch-target")
      throw new HttpError(
        503,
        "The synchronized workflow definition is stale. Wait for background sync before dispatching.",
      );
    if (stale && read.operation === "details") value.coverage ??= [];
    if (stale && read.operation === "report" && value.state === "current") {
      value.state = "stale";
      value.reason =
        "Background synchronization is stale; showing the last observation.";
    }
    if (stale && read.operation === "dispatch-discover")
      value.warnings = [
        ...(value.warnings ?? []),
        "Background synchronization is stale; workflow choices may have changed.",
      ];
    if (read.operation === "snapshot") {
      const snapshot = value as MaintenanceSnapshot;
      snapshot.items = snapshot.items.filter(
        (r) =>
          allowed.has(r.repository) &&
          !selection.exclusions.includes(r.repository),
      );
      snapshot.issues = snapshot.issues?.filter(
        (r) =>
          allowed.has(r.repository) &&
          !selection.exclusions.includes(r.repository),
      );
      snapshot.repositories = snapshot.repositories.filter(
        (r) =>
          allowed.has(r.repository) &&
          !selection.exclusions.includes(r.repository),
      );
      if (snapshot.details) snapshot.details = matchingDetails(snapshot);
      if (stale)
        snapshot.repositories = snapshot.repositories.map((r) => ({
          ...r,
          available: false,
          reason:
            "Background synchronization is stale or unavailable; showing the last observation.",
        }));
    }
    if (read.operation === "activity")
      value.events = value.events.filter((r: { repository: string }) =>
        allowed.has(r.repository),
      );
    return {
      pending: false as const,
      value: stale ? staleResource(value) : value,
    };
  }
  prune() {
    this.db
      .prepare("DELETE FROM maintenance_display WHERE touched<?")
      .run(this.now() - RETENTION);
    const rows = this.db
      .prepare(
        "SELECT rowid,length(CAST(COALESCE(value,'') AS BLOB))+length(request) AS bytes FROM maintenance_display ORDER BY touched DESC,rowid DESC",
      )
      .all();
    let bytes = 0;
    for (const [index, row] of rows.entries()) {
      bytes += Number(row.bytes ?? 0);
      if (index >= 512 || bytes > MAX_BYTES)
        this.db
          .prepare("DELETE FROM maintenance_display WHERE rowid=?")
          .run(row.rowid);
    }
  }
}
