import type { MaintenanceSnapshot } from "./types";
import { matchingDetails } from "./snapshot-details";

/** Reviewed deprecated Deno roots, matching coordinator monitoring exclusions. */
export const retiredRepositories = new Set([
  "lapismd/nostr-auth",
  "lapismd/terminal-host",
  "lapismd/ai-host",
  "lapismd/ai-controller",
  "lapismd/agent-redaction",
]);
export const activeRepository = (repository: string) =>
  !retiredRepositories.has(repository.toLowerCase());

/** Hide retained observations immediately without deleting their audit history. */
export function activeSnapshot(
  snapshot: MaintenanceSnapshot,
): MaintenanceSnapshot {
  const active = {
    ...snapshot,
    repositories: snapshot.repositories.filter((r) =>
      activeRepository(r.repository),
    ),
    items: snapshot.items.filter((r) => activeRepository(r.repository)),
    ...(snapshot.issues
      ? {
          issues: snapshot.issues.filter((r) => activeRepository(r.repository)),
        }
      : {}),
  };
  if (active.details) active.details = matchingDetails(active);
  return active;
}
