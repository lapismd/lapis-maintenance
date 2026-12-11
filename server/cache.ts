import { summaryQuery } from "../src/github/pull-summary-query";
import type { GithubPull } from "../src/github/models";
import type { DatabaseSync } from "node:sqlite";
import type {
  CachedResponse,
  CacheTransform,
  ResponseCache,
} from "../src/cache/response-cache";
import {
  MAX_STORE_BYTES,
  MAX_CACHE_ENTRIES,
  MAX_ENTRY_BYTES,
  RETENTION_MS,
} from "../src/cache/limits";

/** Bounded, credential-free response storage shared by the poller and API. */
export class SqliteCache implements ResponseCache {
  readonly kind = "indexeddb" as const;
  constructor(
    private db: DatabaseSync,
    private partition: string,
  ) {}
  async get(key: string): Promise<CachedResponse | undefined> {
    const row = this.db
      .prepare(
        "SELECT value,touched FROM maintenance_responses WHERE partition=? AND key=?",
      )
      .get(this.partition, key);
    if (!row) return;
    if (Date.now() - Number(row.touched) > RETENTION_MS) {
      await this.remove(key);
      return;
    }
    return JSON.parse(String(row.value));
  }
  async put(key: string, value: CachedResponse) {
    const text = JSON.stringify(value),
      bytes = Buffer.byteLength(key + text);
    if (bytes > MAX_ENTRY_BYTES) {
      await this.remove(key);
      return;
    }
    this.db
      .prepare(
        `INSERT INTO maintenance_responses VALUES (?,?,?,?,?)
        ON CONFLICT(partition,key) DO UPDATE SET value=excluded.value,
        touched=excluded.touched,bytes=excluded.bytes`,
      )
      .run(this.partition, key, text, Date.now(), bytes);
    this.prune();
  }
  prune() {
    this.db
      .prepare("DELETE FROM maintenance_responses WHERE touched<?")
      .run(Date.now() - RETENTION_MS);
    const rows = this.db
      .prepare(
        "SELECT rowid,bytes FROM maintenance_responses ORDER BY touched DESC,rowid DESC",
      )
      .all();
    let bytes = 0;
    for (const [index, row] of rows.entries()) {
      bytes += Number(row.bytes);
      if (index >= MAX_CACHE_ENTRIES || bytes > MAX_STORE_BYTES)
        this.db
          .prepare("DELETE FROM maintenance_responses WHERE rowid=?")
          .run(row.rowid);
    }
  }
  async remove(key: string) {
    this.db
      .prepare("DELETE FROM maintenance_responses WHERE partition=? AND key=?")
      .run(this.partition, key);
  }
  async removePrefix(prefix: string) {
    this.db
      .prepare(
        "DELETE FROM maintenance_responses WHERE partition=? AND substr(key,1,?)=?",
      )
      .run(this.partition, prefix.length, prefix);
  }
  async sweep(transform: CacheTransform) {
    const rows = this.db
      .prepare("SELECT key,value FROM maintenance_responses WHERE partition=?")
      .all(this.partition);
    for (const row of rows) {
      const before = JSON.parse(String(row.value));
      const after = transform(String(row.key), before);
      if (!after) await this.remove(String(row.key));
      else if (after !== before) await this.put(String(row.key), after);
    }
    this.prune();
  }
  async clear() {
    this.db
      .prepare("DELETE FROM maintenance_responses WHERE partition=?")
      .run(this.partition);
  }
  async close() {} // The server owns the shared connection.
}

/** Only provider-independent REST facts may come from the read-only mirror. */
export class AccountCache extends SqliteCache {
  constructor(
    private database: DatabaseSync,
    partition: string,
    private mirror: SqliteCache,
  ) {
    super(database, partition);
  }
  async get(key: string) {
    const account = await super.get(key);
    if (!key.startsWith("json:") && !key.startsWith("application/")) {
      const latest = Number(
        this.database
          .prepare(
            "SELECT MAX(observed) n FROM maintenance_sync WHERE failed=0",
          )
          .get()?.n ?? 0,
      );
      return account && account.fetchedAt >= latest ? account : undefined;
    }
    if (!sharedProviderKey(key)) return account;
    const shared = await this.mirror.get(key);
    return shared &&
      Date.now() - shared.fetchedAt < 300_000 &&
      (!account || shared.fetchedAt > account.fetchedAt)
      ? shared
      : account;
  }
}
/** Metadata permissions and environment eligibility are always account-owned. */
export function sharedProviderKey(key: string) {
  if (
    !/^(?:json|application\/vnd\.github\.raw\+json):\/repos\/lapismd\/[^/]+\//.test(
      key,
    ) ||
    /\/pending_deployments|\/environments/.test(key)
  )
    return false;
  if (!key.includes("/graphql:"))
    return /\/repos\/lapismd\/[^/]+\/(?:pulls(?:\/\d+(?:\/reviews)?)?|issues|commits\/[^/?]+(?:\/(?:check-runs|statuses))?|actions\/runs(?:\/\d+(?:\/(?:attempts\/\d+\/)?jobs)?)?|contents\/config\/repositories\.json)(?:\?|$)/.test(
      key,
    );
  try {
    const [query, variables] = JSON.parse(
      key.slice(key.indexOf("/graphql:") + 9),
    );
    const count = Object.keys(variables).filter((key) =>
      /^n\d+$/.test(key),
    ).length;
    return (
      count > 0 &&
      count <= 20 &&
      query ===
        summaryQuery(Array.from({ length: count }, () => ({}) as GithubPull))
    );
  } catch {
    return false;
  }
}
