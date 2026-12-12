import type { DatabaseSync } from "node:sqlite";
import type { DisplayRead } from "./read-request";
import { readKey } from "./read-request";
import type { MaintenanceSnapshot } from "../src/maintenance/types";
import { matchingDetails } from "../src/maintenance/snapshot-details";
import { snapshotReview } from "../src/github/snapshot-reviews";
import { retiredTarget } from "./retired-target";
import { HttpError } from "./http";

/** Primary card resources are one atomic background observation with the inbox. */
export function snapshotCard(
  db: DatabaseSync,
  partition: string,
  read: DisplayRead,
  freshAfter: number,
) {
  if (read.operation !== "details" && read.operation !== "review") return;
  const row = db
    .prepare(
      "SELECT value,observed,failed FROM maintenance_display WHERE partition=? AND key=?",
    )
    .get(partition, readKey({ operation: "snapshot" }));
  if (!row?.value) return;
  const snapshot = JSON.parse(String(row.value)) as MaintenanceSnapshot;
  if (
    !row.failed &&
    Number(row.observed) >= freshAfter &&
    retiredTarget(snapshot, read.id)
  )
    throw new HttpError(
      410,
      "This item has finished or left the attention queue.",
    );
  if (
    read.operation === "review" &&
    (read.resource === "activity" || read.cursor)
  )
    return;
  const details = matchingDetails(snapshot),
    detail = details.find((detail) => detail.item.id === read.id);
  if (!detail) return;
  const value =
    read.operation === "details"
      ? detail
      : snapshotReview(detail, details)[read.resource];
  if (value === undefined) return;
  return {
    observed: row.observed,
    failed: row.failed,
    value: JSON.stringify(value),
  };
}
