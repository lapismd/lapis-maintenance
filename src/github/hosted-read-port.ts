import type {
  MaintenanceReadPort,
  MaintenanceSnapshot,
  MaintenanceDetail,
  MaintenanceCommandPort,
} from "../maintenance/types";
import type { ResponseCache } from "../cache/response-cache";
import { readCachedView, saveCachedView } from "../cache/view-cache";
import type { HostedApi } from "./hosted-api";
import type { CoordinatorEvidence } from "../maintenance/operator-types";
import { patchRepository } from "../maintenance/repository-snapshot";
import type { RepositoryDefault } from "./models";
import { matchingDetails } from "../maintenance/snapshot-details";
import { snapshotReview } from "./snapshot-reviews";
import { targetKey } from "../maintenance/types";
import type { ReviewResources } from "../maintenance/review/types";
export class HostedReadPort implements MaintenanceReadPort {
  onSnapshot: (snapshot: MaintenanceSnapshot) => void = () => {};
  private details = new Map<string, MaintenanceDetail>();
  private versions = new Map<string, number>();
  private snapshot: MaintenanceSnapshot | null = null;
  private prepared = new Map<string, Partial<ReviewResources>>();
  constructor(
    private api: HostedApi,
    private cache: ResponseCache,
    private onDefaults?: (repositories: RepositoryDefault[]) => void,
  ) {}
  seed(id: string) {
    return this.details.get(id);
  }
  reviewPreview(id: string) {
    return this.prepared.get(id);
  }
  remember(detail: MaintenanceDetail) {
    this.details.set(detail.item.id, detail);
  }
  version(repository: string) {
    return this.versions.get(repository) ?? 0;
  }
  hold(repository: string) {
    return this.snapshot?.repositories.find(
      (row) => row.repository === repository,
    )?.holdReason;
  }
  private retain(snapshot: MaintenanceSnapshot) {
    this.onDefaults?.(
      snapshot.repositories.map((row) => ({ repository: row.repository })),
    );
    this.snapshot = snapshot;
    const details = matchingDetails(snapshot);
    const byId = new Map(details.map((detail) => [detail.item.id, detail]));
    this.prepared = new Map(
      details.map((detail) => [
        detail.item.id,
        snapshotReview(detail, details),
      ]),
    );
    for (const item of snapshot.items) {
      const previous = this.details.get(item.id);
      this.details.set(
        item.id,
        byId.get(item.id) ??
          (previous &&
          targetKey(previous.item.target) === targetKey(item.target)
            ? { ...previous, item }
            : { item, description: "", checks: [] }),
      );
    }
    for (const id of this.details.keys())
      if (!snapshot.items.some((item) => item.id === id))
        this.details.delete(id);
    this.onSnapshot(snapshot);
    return snapshot;
  }
  async readSnapshot(
    signal: AbortSignal,
    options: Parameters<MaintenanceReadPort["readSnapshot"]>[1] = {},
  ) {
    const cached = await readCachedView(
      this.cache,
      this.api.selection,
      Date.now(),
    );
    signal.throwIfAborted();
    if (cached)
      options?.onProgress?.({
        ...cached,
        items: cached.items.map((item) => ({
          ...item,
          actions: item.actions.map((action) => ({
            ...action,
            available: false,
            reason: "Refreshing server authority.",
          })),
        })),
      });
    const snapshot = await this.api.request<MaintenanceSnapshot>(
      "snapshot",
      { force: options?.force },
      signal,
    );
    signal.throwIfAborted();
    this.retain(snapshot);
    await saveCachedView(this.cache, this.api.selection, snapshot);
    return snapshot;
  }
  async refreshRepository(repository: string, signal: AbortSignal) {
    const snapshot = await this.api.request<MaintenanceSnapshot>(
      "refresh",
      { repository },
      signal,
    );
    signal.throwIfAborted();
    this.versions.set(repository, this.version(repository) + 1);
    this.retain(
      this.snapshot
        ? patchRepository(this.snapshot, snapshot, repository)
        : snapshot,
    );
    return snapshot;
  }
  async readDetails(
    id: string,
    signal: AbortSignal,
    options: Parameters<MaintenanceReadPort["readDetails"]>[2] = {},
  ) {
    signal.throwIfAborted();
    if (!options.fresh && this.prepared.has(id)) return this.details.get(id)!;
    const detail = await this.api.request<MaintenanceDetail>(
      "details",
      { id, fresh: options?.fresh },
      signal,
    );
    signal.throwIfAborted();
    this.remember(detail);
    return detail;
  }
  readCoordinatorReport(signal: AbortSignal, options?: { force?: boolean }) {
    return this.api.request<CoordinatorEvidence>(
      "report",
      { force: options?.force },
      signal,
    );
  }
  async drain() {}
}
export function hostedCommands(api: HostedApi): MaintenanceCommandPort {
  return {
    execute: (command, signal = new AbortController().signal) =>
      api.request("command", { command }, signal),
  };
}
