import { visibleItems } from "./filtering";
import {
  filterRepositories,
  type RepositoryActionState,
} from "./repository-actions";
import { OperatorReports } from "./operator-report.svelte";
import { activeSnapshot } from "./retired-repositories";
import { MaintenanceCommands } from "./commands.svelte";
import { patchRepository } from "./repository-snapshot";
import {
  MaintenanceReadError,
  targetKey,
  type MaintenanceCommand,
  type MaintenanceDetail,
  type MaintenanceReadPort,
  type MaintenanceCommandPort,
  type MaintenanceSnapshot,
  type ItemKind,
  type ItemStatus,
  type View,
} from "./types";

/** Host-owned production state. A catalog adapter is injected, never imported. */
export class MaintenanceController {
  snapshot = $state.raw<MaintenanceSnapshot | null>(null);
  detail = $state.raw<MaintenanceDetail | null>(null);
  selectedId = $state<string | null>(null);
  phase = $state<"idle" | "loading" | "refreshing" | "ready" | "error">("idle");
  detailLoading = $state(false);
  error = $state<MaintenanceReadError | null>(null);
  detailError = $state<string | null>(null);
  refreshingRepository = $state<string | null>(null);
  query = $state("");
  kinds = $state<ItemKind[]>([]);
  repositories = $state<string[]>([]);
  statuses = $state<ItemStatus[]>([]);
  repositoryStatuses = $state<RepositoryActionState[]>([]);
  view = $state<View>("inbox");
  repositoryHome = $state<string | null>(null);
  connected = $state(true);
  readonly commands: MaintenanceCommands;
  readonly reports: OperatorReports;
  #read: MaintenanceReadPort;
  #disposed = false;
  #readSequence = 0;
  #detailSequence = 0;
  #readAbort?: AbortController;
  #detailAbort?: AbortController;
  #repositoryAbort?: AbortController;
  constructor(
    read: MaintenanceReadPort,
    write: MaintenanceCommandPort,
    connected = true,
  ) {
    this.#read = read;
    this.reports = new OperatorReports(read);
    this.connected = connected;
    this.commands = new MaintenanceCommands(read, write, (command) =>
      this.refreshAffected(command),
    );
  }
  get repositoryRows() {
    return filterRepositories(
      this.snapshot?.repositories ?? [],
      this.repositoryStatuses,
    );
  }
  get items() {
    return visibleItems(this.snapshot, this);
  }
  get counts() {
    const items = this.items;
    return {
      total: items.length,
      approvals: items.filter((i) => i.status === "approval-wait").length,
      failures: items.filter((i) => i.status === "failed").length,
      reviews: items.filter(
        (i) => i.status === "review-needed" || i.status === "draft",
      ).length,
    };
  }
  get unavailable() {
    return (
      this.snapshot?.repositories.filter((r) => !r.available && !r.loading) ??
      []
    );
  }
  isRefreshing(id: string): boolean {
    const item = this.snapshot?.items.find((item) => item.id === id);
    return (
      !!item &&
      ((this.detailLoading && this.selectedId === id) ||
        this.refreshingRepository === item.repository ||
        (["loading", "refreshing"].includes(this.phase) &&
          !!this.snapshot?.repositories.find(
            (row) => row.repository === item.repository,
          )?.loading))
    );
  }
  async connect(): Promise<void> {
    if (!this.#disposed) {
      this.connected = true;
      await this.refresh();
    }
  }
  disconnect(): void {
    if (this.commands.busy) return;
    ++this.#readSequence;
    ++this.#detailSequence;
    this.#readAbort?.abort();
    this.#detailAbort?.abort();
    this.#repositoryAbort?.abort();
    this.refreshingRepository = null;
    this.connected = false;
    this.reports.clear();
    this.snapshot = null;
    this.detail = null;
    this.selectedId = null;
    this.phase = "idle";
    this.error = null;
    this.detailError = null;
    this.detailLoading = false;
    this.commands.cancel();
    this.commands.receipts = [];
  }
  async refresh(force = false): Promise<void> {
    if (this.#disposed || !this.connected) return;
    const generation = ++this.#readSequence;
    this.#readAbort?.abort();
    this.#readAbort = new AbortController();
    this.phase = this.snapshot ? "refreshing" : "loading";
    this.error = null;
    if (this.reports.evidence || (force && this.view === "operations"))
      void this.reports.refresh(force);
    try {
      const snapshot = await this.#read.readSnapshot(this.#readAbort.signal, {
        force,
        onProgress: (snapshot) => {
          if (!this.#disposed && generation === this.#readSequence)
            this.snapshot = activeSnapshot(snapshot);
        },
      });
      if (this.#disposed || generation !== this.#readSequence) return;
      this.snapshot = activeSnapshot(snapshot);
      this.phase = "ready";
      if (this.selectedId) {
        if (snapshot.items.some((i) => i.id === this.selectedId))
          await this.select(this.selectedId, force);
        else this.closeDetail();
      }
    } catch (error) {
      if (this.#disposed || generation !== this.#readSequence) return;
      this.error =
        error instanceof MaintenanceReadError
          ? error
          : new MaintenanceReadError(
              error instanceof Error ? error.message : "Refresh failed",
            );
      this.phase = "error";
    }
  }
  async select(id: string, fresh = false): Promise<void> {
    if (this.#disposed || !this.connected) return;
    if (!fresh && this.selectedId === id && this.detailLoading) return;
    const sequence = ++this.#detailSequence;
    this.#detailAbort?.abort();
    this.#detailAbort = new AbortController();
    if (this.selectedId !== id) this.detail = null;
    this.selectedId = id;
    this.detailLoading = true;
    this.detailError = null;
    try {
      const detail = await this.#read.readDetails(
        id,
        this.#detailAbort.signal,
        {
          fresh,
          onProgress: (detail) => {
            const current = this.snapshot?.items.find((item) => item.id === id);
            if (
              !fresh &&
              !this.#disposed &&
              sequence === this.#detailSequence &&
              !this.#detailAbort?.signal.aborted &&
              detail.item.id === id &&
              current &&
              targetKey(current.target) === targetKey(detail.item.target)
            )
              this.detail = detail;
          },
        },
      );
      if (
        !this.#disposed &&
        sequence === this.#detailSequence &&
        detail.item.id === id
      )
        this.detail = detail;
    } catch (error) {
      if (!this.#disposed && sequence === this.#detailSequence) {
        if (error instanceof MaintenanceReadError && error.discardPreview)
          this.detail = null;
        this.detailError =
          error instanceof Error ? error.message : "Details unavailable";
      }
    } finally {
      if (!this.#disposed && sequence === this.#detailSequence)
        this.detailLoading = false;
    }
  }
  closeDetail(): void {
    ++this.#detailSequence;
    this.#detailAbort?.abort();
    this.selectedId = null;
    this.detail = null;
    this.detailError = null;
    this.detailLoading = false;
  }
  async refreshAffected(command: MaintenanceCommand): Promise<void> {
    if (this.#disposed || !this.connected) return;
    this.#repositoryAbort?.abort();
    const abort = new AbortController();
    this.#repositoryAbort = abort;
    this.refreshingRepository = command.repository;
    try {
      const patch = await this.#read.refreshRepository(
        command.repository,
        abort.signal,
      );
      if (this.#disposed || abort.signal.aborted) return;
      const selected = this.snapshot?.items.find(
        (item) => item.id === this.selectedId,
      );
      this.snapshot = this.snapshot
        ? patchRepository(this.snapshot, patch, command.repository)
        : patch;
      if (this.selectedId && selected?.repository === command.repository) {
        if (patch.items.some((item) => item.id === this.selectedId))
          await this.select(this.selectedId, true);
        else this.closeDetail();
      }
    } catch (error) {
      if (!this.#disposed && !abort.signal.aborted)
        this.error =
          error instanceof MaintenanceReadError
            ? error
            : new MaintenanceReadError(
                error instanceof Error
                  ? error.message
                  : "Repository refresh failed",
              );
    } finally {
      if (this.#repositoryAbort === abort) this.refreshingRepository = null;
    }
  }
  openRepository(repository?: string, home = true): void {
    if (repository && !home) {
      this.showRepositoryInInbox(repository);
      return;
    }
    this.repositoryHome = repository || null;
    this.closeDetail();
    if (!repository) {
      this.repositories = [];
      this.view = "inbox";
    }
  }
  showRepositoryInInbox(repository: string): void {
    this.repositoryHome = null;
    this.view = "inbox";
    this.repositories = [repository];
  }
  toggleRepository(repository: string): void {
    this.repositories = this.repositories.includes(repository)
      ? this.repositories.filter((value) => value !== repository)
      : [...this.repositories, repository];
  }
  resetFilters(): void {
    this.query = "";
    this.kinds = [];
    this.repositories = [];
    this.statuses = [];
    this.repositoryStatuses = [];
  }
  dispose(): void {
    this.#disposed = true;
    ++this.#readSequence;
    ++this.#detailSequence;
    this.#readAbort?.abort();
    this.#detailAbort?.abort();
    this.#repositoryAbort?.abort();
    this.commands.dispose();
    this.reports.dispose();
  }
}
