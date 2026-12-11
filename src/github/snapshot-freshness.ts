import type { MaintenanceSnapshot } from "../maintenance/types";
import { matchingDetails } from "../maintenance/snapshot-details";

/** Summary-only legacy views cannot establish ready-to-open inbox cards. */
export function freshInbox(
  snapshot: MaintenanceSnapshot,
  now: number,
  force = false,
) {
  return (
    !force &&
    Array.isArray(snapshot.details) &&
    matchingDetails(snapshot).length === snapshot.items.length &&
    now - Date.parse(snapshot.fetchedAt) < 300_000 &&
    !snapshot.repositories.some(
      (repo) => repo.loading || (repo.available && !repo.actions),
    )
  );
}
