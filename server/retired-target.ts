import { targetKey } from "../src/maintenance/types";
import type { DatabaseSync } from "node:sqlite";
import { readKey, type DisplayRead } from "./read-request";
import type { MaintenanceSnapshot } from "../src/maintenance/types";

/** Missing rows prove resolution only with complete kind-specific inventory. */
export function retiredTarget(snapshot: MaintenanceSnapshot, id: string) {
  if (snapshot.items.some((item) => item.id === id)) return false;
  const repository = id.split(":")[1];
  const coverage = snapshot.repositories.find(
    (row) => row.repository === repository,
  );
  const kind = id.startsWith("pr:") ? "pullRequests" : "workflows";
  return coverage?.inventory?.[kind] === true;
}

export function retireTargetResources(
  db: DatabaseSync,
  partition: string,
  snapshot: MaintenanceSnapshot,
) {
  const previous = db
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
  for (const row of db
    .prepare("SELECT key,request FROM maintenance_display WHERE partition=?")
    .all(partition)) {
    const request = JSON.parse(String(row.request)) as DisplayRead;
    if ("id" in request && changed.has(request.id))
      db.prepare(
        retiredTarget(snapshot, request.id)
          ? "DELETE FROM maintenance_display WHERE partition=? AND key=?"
          : "UPDATE maintenance_display SET value=NULL,observed=0,failed=0 WHERE partition=? AND key=?",
      ).run(partition, row.key);
  }
}
