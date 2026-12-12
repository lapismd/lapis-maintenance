import type { DatabaseSync } from "node:sqlite";
import { setTimeout as sleep } from "node:timers/promises";
import type { Authentication } from "./auth";
import type { AuthSession } from "./auth-store";
import type { MaintenanceSnapshot } from "../src/maintenance/types";
import { ProviderWorkspace } from "./runtime";
import { collectRead } from "./collect-read";
import { SyncedResources, SYNC_INTERVAL } from "./synced-resources";
import {
  allRepositories,
  readKey,
  readRepositories,
  type DisplayRead,
} from "./read-request";
import { repositoryNames } from "./store";
import { patchRepository } from "../src/maintenance/repository-snapshot";

/** Owns all account-specific provider reads independently of HTTP request lifetimes. */
export class BackgroundSync {
  readonly resources: SyncedResources;
  private abort = new AbortController();
  private running = new Map<
    string,
    { abort: AbortController; task: Promise<void> }
  >();
  private after = new Map<string, number>();
  private blocked = new Map<string, number>();
  private attempted = new Map<string, number>();
  private revision = new Map<string, number>();
  private loop?: Promise<void>;
  private pruned = 0;
  private refreshes = new Map<string, Set<string>>();
  constructor(
    private db: DatabaseSync,
    private auth: Authentication,
    private send: typeof fetch = fetch,
    private now = Date.now,
  ) {
    this.resources = new SyncedResources(db, now);
  }
  start() {
    this.loop ??= (async () => {
      while (!this.abort.signal.aborted) {
        await this.tick().catch(() => {
          if (!this.abort.signal.aborted)
            console.warn(
              "Account display synchronization unavailable; retrying.",
            );
        });
        await sleep(1000, undefined, { signal: this.abort.signal });
      }
    })().catch(() => {});
  }
  /** Explicit commands enqueue read-only work; HTTP never waits for collection. */
  requestRepository(partition: string, repository: string) {
    if (!repositoryNames(this.db).includes(repository)) return;
    const pending = this.refreshes.get(partition) ?? new Set<string>();
    pending.add(repository);
    this.refreshes.set(partition, pending);
  }
  async tick() {
    if (this.now() - this.pruned >= SYNC_INTERVAL) {
      this.resources.prune();
      this.pruned = this.now();
    }
    const revision = Number(
      this.db
        .prepare("SELECT MAX(observed) n FROM maintenance_sync WHERE failed=0")
        .get()?.n ?? 0,
    );
    for (const session of this.auth.store.activeSessions()) {
      const requested =
        this.resources.uncollected(session.partition) ||
        !!this.refreshes.get(session.partition)?.size;
      const urgent =
        requested || revision > (this.revision.get(session.partition) ?? 0);
      if (
        !this.auth.allowed(session) ||
        this.running.has(session.id) ||
        (this.blocked.get(session.partition) ?? 0) > this.now() ||
        ((this.after.get(session.partition) ?? 0) > this.now() &&
          (!urgent ||
            this.now() - (this.attempted.get(session.partition) ?? 0) <
              (requested ? 5000 : 60_000)))
      )
        continue;
      this.after.set(session.partition, this.now() + SYNC_INTERVAL);
      this.attempted.set(session.partition, this.now());
      this.revision.set(session.partition, revision);
      const abort = new AbortController();
      const task = this.collect(
        session,
        AbortSignal.any([
          abort.signal,
          this.abort.signal,
          AbortSignal.timeout(180_000),
        ]),
      )
        .catch((error) => {
          this.defer(session.partition, error);
          if (
            !abort.signal.aborted &&
            !this.abort.signal.aborted &&
            this.auth.store.hasSession(session.id)
          )
            this.resources.invalidate(session.partition);
        })
        .finally(() => this.running.delete(session.id));
      this.running.set(session.id, { abort, task });
    }
    await Promise.all([...this.running.values()].map((row) => row.task));
  }
  health() {
    const sessions = this.auth.store
      .activeSessions()
      .filter((session) => this.auth.allowed(session));
    return {
      accounts: sessions.length,
      fresh: sessions.every((session) =>
        this.resources.fresh(session.partition),
      ),
    };
  }
  private async collect(session: AuthSession, signal: AbortSignal) {
    const requested =
      this.refreshes.get(session.partition) ?? new Set<string>();
    this.refreshes.delete(session.partition);
    const workspace = new ProviderWorkspace(
      this.db,
      session,
      this.send,
      allRepositories,
      this.now,
    );
    const active = () => {
      signal.throwIfAborted();
      return this.auth.store.hasSession(session.id);
    };
    try {
      await this.auth.identity(session, signal);
      if (!active()) return;
      const denied = await workspace.inventory(signal);
      if (!active()) return;
      const allowed = repositoryNames(this.db).filter(
        (r) => !denied.includes(r),
      );
      this.resources.authorize(session.partition, allowed);
      const snapshotRead: DisplayRead = { operation: "snapshot" };
      let snapshot: MaintenanceSnapshot;
      try {
        snapshot = (await collectRead(
          workspace,
          snapshotRead,
          signal,
        )) as MaintenanceSnapshot;
        for (const repository of requested)
          if (allowed.includes(repository))
            snapshot = patchRepository(
              snapshot,
              await workspace.refresh(repository, signal),
              repository,
            );
        if (!active()) return;
        this.resources.publish(session.partition, snapshotRead, snapshot);
      } catch (error) {
        if (active()) this.resources.fail(session.partition, snapshotRead);
        throw error;
      }
      // Primary cards are in the snapshot; only secondary subscriptions need warming.
      const wanted = this.resources.pending(session.partition);
      const reads = [
        ...new Map(
          wanted
            .filter((r) => r.operation !== "snapshot")
            .map((r) => [readKey(r), r]),
        ).values(),
      ].slice(0, 256);
      let next = 0;
      await Promise.all(
        Array.from({ length: 2 }, async () => {
          while (
            next < reads.length &&
            active() &&
            (this.blocked.get(session.partition) ?? 0) <= this.now()
          ) {
            const read = reads[next++]!;
            if (readRepositories(read).some((r) => !allowed.includes(r))) {
              this.resources.fail(session.partition, read);
              continue;
            }
            try {
              const value = await collectRead(workspace, read, signal);
              if (active())
                this.resources.publish(session.partition, read, value);
            } catch (error) {
              this.defer(session.partition, error);
              if (active()) this.resources.fail(session.partition, read);
            }
          }
        }),
      );
    } catch (error) {
      if (this.auth.store.hasSession(session.id))
        for (const repository of requested)
          this.requestRepository(session.partition, repository);
      throw error;
    } finally {
      await workspace.close();
    }
  }
  private defer(partition: string, error: unknown) {
    if (
      error instanceof Error &&
      "retryAt" in error &&
      typeof error.retryAt === "number"
    )
      this.blocked.set(
        partition,
        Math.max(this.blocked.get(partition) ?? 0, error.retryAt),
      );
  }
  async endSession(id: string) {
    const session = this.auth.store
      .activeSessions()
      .find((row) => row.id === id);
    if (session) this.refreshes.delete(session.partition);
    const running = this.running.get(id);
    running?.abort.abort();
    await running?.task;
  }
  async close() {
    this.abort.abort();
    await this.loop;
    await Promise.allSettled([...this.running.values()].map((row) => row.task));
  }
}
