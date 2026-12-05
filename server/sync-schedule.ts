import type { DatabaseSync } from "node:sqlite";

export const RECONCILE_INTERVAL = 300_000;
/** Durable, coalesced invalidations. Payloads never establish command authority. */
export class SyncSchedule {
  constructor(
    private db: DatabaseSync,
    private now = Date.now,
  ) {
    db.exec(`CREATE TABLE IF NOT EXISTS maintenance_deliveries (
      delivery TEXT PRIMARY KEY, event TEXT NOT NULL, received INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS maintenance_refresh (
      repository TEXT PRIMARY KEY, generation INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0, after INTEGER NOT NULL DEFAULT 0,
      failures INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS maintenance_sync_control (
      key TEXT PRIMARY KEY, value INTEGER NOT NULL);`);
  }
  receive(delivery: string, event: string, repository?: string) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = this.db
        .prepare("INSERT OR IGNORE INTO maintenance_deliveries VALUES (?,?,?)")
        .run(delivery, event, this.now());
      if (result.changes && repository)
        this.db
          .prepare(
            `INSERT INTO maintenance_refresh(repository,generation,after) VALUES (?,1,?)
          ON CONFLICT(repository) DO UPDATE SET generation=generation+1,
          after=CASE WHEN generation=completed THEN MAX(after,excluded.after) ELSE after END`,
          )
          .run(repository, this.now() + 2000);
      this.db
        .prepare("DELETE FROM maintenance_deliveries WHERE received<?")
        .run(this.now() - 7 * 86_400_000);
      this.db
        .prepare(
          `DELETE FROM maintenance_deliveries WHERE delivery IN (
        SELECT delivery FROM maintenance_deliveries ORDER BY received DESC,delivery DESC LIMIT -1 OFFSET 20000)`,
        )
        .run();
      this.db.exec("COMMIT");
      return !!result.changes;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  due(repositories: string[]) {
    if (this.pausedUntil() > this.now()) return [];
    return repositories.filter((repository) => {
      const row = this.db
        .prepare(
          `SELECT q.generation,q.completed,q.after,s.observed,s.failed FROM
        maintenance_refresh q LEFT JOIN maintenance_sync s USING(repository) WHERE q.repository=?`,
        )
        .get(repository);
      if (row && Number(row.after) > this.now()) return false;
      if (row && row.generation !== row.completed) return true;
      const observation =
        row ??
        this.db
          .prepare(
            "SELECT observed,failed FROM maintenance_sync WHERE repository=?",
          )
          .get(repository);
      return (
        Boolean(observation?.failed) ||
        !observation?.observed ||
        this.now() - Number(observation.observed) >= RECONCILE_INTERVAL
      );
    });
  }
  generation(repository: string) {
    this.db
      .prepare(
        "INSERT OR IGNORE INTO maintenance_refresh(repository) VALUES (?)",
      )
      .run(repository);
    return Number(
      this.db
        .prepare(
          "SELECT generation FROM maintenance_refresh WHERE repository=?",
        )
        .get(repository)!.generation,
    );
  }
  finish(
    repository: string,
    generation: number,
    success: boolean,
    retryAt = 0,
  ) {
    const failures = success
      ? 0
      : Number(
          this.db
            .prepare(
              "SELECT failures FROM maintenance_refresh WHERE repository=?",
            )
            .get(repository)?.failures ?? 0,
        ) + 1;
    this.db
      .prepare(
        `UPDATE maintenance_refresh SET completed=CASE WHEN ? THEN ? ELSE completed END,
      failures=?,after=? WHERE repository=?`,
      )
      .run(
        success ? 1 : 0,
        generation,
        failures,
        Math.max(
          retryAt,
          this.now() +
            (success ? 15_000 : 120_000 * 2 ** Math.min(failures, 4)),
        ),
        repository,
      );
    if (retryAt > this.now()) this.pause(retryAt);
  }
  pause(until: number) {
    this.db
      .prepare(
        `INSERT INTO maintenance_sync_control VALUES ('provider',?)
      ON CONFLICT(key) DO UPDATE SET value=MAX(value,excluded.value)`,
      )
      .run(until);
  }
  pausedUntil() {
    return Number(
      this.db
        .prepare(
          "SELECT value FROM maintenance_sync_control WHERE key='provider'",
        )
        .get()?.value ?? 0,
    );
  }
  stats() {
    return {
      receivedAt:
        this.db
          .prepare("SELECT MAX(received) AS n FROM maintenance_deliveries")
          .get()?.n ?? null,
      pending: Number(
        this.db
          .prepare(
            "SELECT count(*) AS n FROM maintenance_refresh WHERE generation<>completed",
          )
          .get()!.n,
      ),
      pausedUntil: this.pausedUntil() || null,
    };
  }
}
