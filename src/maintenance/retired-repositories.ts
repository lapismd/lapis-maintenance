import type { MaintenanceSnapshot } from "./types";

/** Reviewed deprecated Deno roots, matching coordinator monitoring exclusions. */
export const retiredRepositories = new Set([
  "lapismd/lapis-community",
  "lapismd/nostr-auth",
  "lapismd/nostr-relay",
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
  return {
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
}
