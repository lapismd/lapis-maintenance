import { providerFetch } from "./provider-fetch";
import type { DatabaseSync } from "node:sqlite";
import { GithubTransport } from "../src/github/transport";
import { GithubReadPort } from "../src/github/read-port";
import { GithubReviewPort } from "../src/github/review-port";
import { GithubActivityPort } from "../src/github/activity-port";
import { DispatchReads } from "../src/github/dispatch-reads";
import type { RepositorySelection } from "../src/github/models";
import type { AuthSession } from "./auth-store";
import { SqliteCache, AccountCache } from "./cache";
import { hostedDiscovery } from "./discovery";
import { repositoryNames } from "./store";
import { HttpError } from "./http";
import type { ActivityQuery } from "../src/maintenance/activity/types";
import { patchRepository } from "../src/maintenance/repository-snapshot";
import { matchingDetails } from "../src/maintenance/snapshot-details";
import { snapshotReview } from "../src/github/snapshot-reviews";

export class ProviderWorkspace {
  readonly client: GithubTransport;
  readonly reader: GithubReadPort;
  readonly review: GithubReviewPort;
  readonly activity: GithubActivityPort;
  readonly dispatch: DispatchReads;
  readonly selection: RepositorySelection;
  private snapshot: Awaited<ReturnType<GithubReadPort["readSnapshot"]>> | null =
    null;
  private permitted = new Map<string, number>();
  private denied = new Set<string>();
  constructor(
    private db: DatabaseSync,
    private session: AuthSession,
    private send: typeof fetch = fetch,
    selection: RepositorySelection = { additions: [], exclusions: [] },
    private now = Date.now,
  ) {
    this.send = providerFetch(db, session.token, "account", send);
    this.selection = structuredClone(selection);
    const cache = new AccountCache(
      db,
      "account:" + session.partition,
      new SqliteCache(db, "mirror"),
    );
    this.client = new GithubTransport(
      session.token,
      cache,
      this.transport,
      this.now,
    );
    const discovery = hostedDiscovery(db);
    this.reader = new GithubReadPort(
      this.client,
      () => this.selection,
      this.now,
      session.user.login,
      cache,
      undefined,
      async (...args) => {
        const result = this.denied.has("lapismd/dependency-automation")
          ? {
              repositories: new Map(
                repositoryNames(db).map((repository) => [
                  repository,
                  { repository },
                ]),
              ),
              defaults: repositoryNames(db).map((repository) => ({
                repository,
              })),
              coverage: [],
            }
          : await discovery(...args);
        for (const repository of this.denied)
          result.repositories.delete(repository);
        return result;
      },
    );
    this.review = new GithubReviewPort(
      this.client,
      this.reader,
      session.user.login,
      () => JSON.stringify(this.selection),
      cache,
    );
    this.activity = new GithubActivityPort(
      this.client,
      () => this.snapshot,
      cache,
    );
    this.dispatch = new DispatchReads(this.client);
  }
  private transport: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.origin !== "https://api.github.com")
      throw new HttpError(400, "Unexpected provider origin.");
    const match = /^\/repos\/(lapismd\/[^/]+)(?:\/|$)/.exec(url.pathname);
    if (match) this.assertRepository(decodeURIComponent(match[1]!));
    return this.send(input, init);
  };
  assertRepository(repository: string) {
    if (!repositoryNames(this.db).includes(repository))
      throw new HttpError(
        403,
        "This repository is outside the monitored scope.",
      );
  }
  /** Check account access before any shared mirror or normalized cache is exposed. */
  async authorize(repository: string, signal: AbortSignal) {
    this.assertRepository(repository);
    if (this.now() - (this.permitted.get(repository) ?? 0) < 60_000) return;
    let observed = this.now();
    await this.client.read(`/repos/${repository}`, signal, {
      ttl: 60_000,
      priority: "background",
      onObservation: (time) => {
        observed = Math.min(observed, time);
      },
    });
    this.permitted.set(repository, observed);
  }
  async inventory(signal: AbortSignal) {
    const denied: string[] = [];
    await Promise.all(
      repositoryNames(this.db).map(async (repository) => {
        try {
          await this.authorize(repository, signal);
        } catch (error) {
          signal.throwIfAborted();
          if (
            error instanceof Error &&
            "status" in error &&
            error.status === 401
          )
            throw error;
          denied.push(repository);
        }
      }),
    );
    return denied;
  }
  async readSnapshot(signal: AbortSignal, force = false) {
    const denied = await this.inventory(signal);
    this.denied = new Set(denied);
    this.snapshot = await this.reader.readSnapshot(signal, { force });
    this.snapshot = {
      ...this.snapshot,
      items: this.snapshot.items.filter(
        (row) => !this.denied.has(row.repository),
      ),
      issues: this.snapshot.issues?.filter(
        (row) => !this.denied.has(row.repository),
      ),
      repositories: [
        ...this.snapshot.repositories.filter(
          (row) => !this.denied.has(row.repository),
        ),
        ...denied
          .filter(
            (repository) => !this.selection.exclusions.includes(repository),
          )
          .map((repository) => ({
            repository,
            available: false,
            reason: "Repository access is unavailable for this account.",
          })),
      ],
    };
    this.snapshot.details = matchingDetails(this.snapshot);
    return this.snapshot;
  }
  preparedReview(id: string) {
    const details = this.snapshot ? matchingDetails(this.snapshot) : [];
    const detail = details.find((detail) => detail.item.id === id);
    return detail ? snapshotReview(detail, details) : undefined;
  }
  async refresh(repository: string, signal: AbortSignal) {
    await this.authorize(repository, signal);
    const result = await this.reader.refreshRepository(repository, signal);
    this.snapshot = this.snapshot
      ? patchRepository(this.snapshot, result, repository)
      : result;
    return result;
  }
  async activityPage(
    query: ActivityQuery,
    cursor: string | undefined,
    signal: AbortSignal,
    force: boolean,
  ) {
    if (!this.snapshot) await this.readSnapshot(signal);
    const denied = new Set(await this.inventory(signal));
    if (this.snapshot)
      this.snapshot = {
        ...this.snapshot,
        items: this.snapshot.items.filter((row) => !denied.has(row.repository)),
        issues: this.snapshot.issues?.filter(
          (row) => !denied.has(row.repository),
        ),
        repositories: this.snapshot.repositories.filter(
          (row) => !denied.has(row.repository),
        ),
      };
    return this.activity.readPage(query, cursor, signal, { force });
  }
  async detail(id: string, signal: AbortSignal, fresh = false) {
    const repository = itemRepository(id);
    await this.authorize(repository, signal);
    if (!this.reader.seed(id)) {
      const detail = await this.reader.refreshRepository(repository, signal);
      this.snapshot = this.snapshot ?? detail;
    }
    return this.reader.readDetails(id, signal, { fresh });
  }
  async close() {
    this.client.dispose();
    this.review.dispose();
    this.activity.dispose();
    await Promise.allSettled([
      this.client.drain(),
      this.reader.drain(),
      this.review.drain(),
      this.activity.drain(),
    ]);
  }
}
export function itemRepository(id: string) {
  const match = /^(?:pr|run|workflow|deployment|approval):([^:]+):/.exec(id);
  if (!match || !/^lapismd\/[^/]+$/.test(match[1]!))
    throw new HttpError(400, "Invalid Maintenance item identity.");
  return match[1]!;
}
