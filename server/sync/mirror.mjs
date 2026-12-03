import { fleetSchema } from "./fleet.mjs";
import { DatabaseSync } from "node:sqlite";
import { repositories, retentionMs } from "./github.mjs";

export const freshnessMs = 10 * 60 * 1000;
export const mirrorPath =
  process.env.LAPIS_MIRROR_PATH ?? "/data/mirror.sqlite";

export function openMirror(path = mirrorPath) {
  const db = new DatabaseSync(path, { timeout: 5_000 });
  db.exec("PRAGMA journal_mode = WAL; BEGIN IMMEDIATE");
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS repo_pulls (
        repository TEXT NOT NULL, number INTEGER NOT NULL, body TEXT NOT NULL, closed_at INTEGER,
        PRIMARY KEY (repository, number)
      );
      CREATE TABLE IF NOT EXISTS repo_observation (
        repository TEXT PRIMARY KEY, last_success INTEGER, failed INTEGER NOT NULL DEFAULT 0
      );
    `);
    if (db.prepare("PRAGMA user_version").get().user_version === 0) {
      const hasTable = db.prepare(
        "SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = ?",
      );
      const legacy = "lapismd/lapis-maintenance";
      if (hasTable.get("pulls")) {
        db.prepare(
          "INSERT INTO repo_pulls SELECT ?, number, body, closed_at FROM pulls",
        ).run(legacy);
      }
      if (hasTable.get("observation")) {
        db.prepare(
          "INSERT INTO repo_observation SELECT ?, last_success, failed FROM observation WHERE id = 1",
        ).run(legacy);
      }
      db.exec("PRAGMA user_version = 1");
    }
    const seed = db.prepare(
      "INSERT OR IGNORE INTO repo_observation (repository) VALUES (?)",
    );
    for (const repository of repositories) seed.run(repository);
    fleetSchema(db);
    db.exec("COMMIT");
    return db;
  } catch (error) {
    db.exec("ROLLBACK");
    db.close();
    throw error;
  }
}

export function publish(db, repository, rows, now) {
  if (!repositories.includes(repository))
    throw new Error("Repository is not tracked");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM repo_pulls WHERE repository = ?").run(repository);
    const insert = db.prepare("INSERT INTO repo_pulls VALUES (?, ?, ?, ?)");
    for (const row of rows) {
      const closed = row.state === "OPEN" ? null : Date.parse(row.closedAt);
      if (closed === null || closed >= now - retentionMs) {
        insert.run(repository, row.number, JSON.stringify(row), closed);
      }
    }
    db.prepare(
      "UPDATE repo_observation SET last_success = ?, failed = 0 WHERE repository = ?",
    ).run(now, repository);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function readState(db, now = Date.now(), withRows = true) {
  db.exec("BEGIN");
  try {
    const lookup = db.prepare(
      "SELECT last_success AS lastSuccess, failed FROM repo_observation WHERE repository = ?",
    );
    const select =
      withRows &&
      db.prepare(`SELECT body FROM repo_pulls
      WHERE repository = ? AND (closed_at IS NULL OR closed_at >= ?) ORDER BY number DESC`);
    const rows = withRows ? [] : undefined;
    const observations = {};
    for (const repository of repositories) {
      const { lastSuccess, failed } = lookup.get(repository);
      const fresh = lastSuccess !== null && now - lastSuccess < freshnessMs;
      observations[repository] = {
        lastSuccess,
        fresh,
        stale: !fresh || failed === 1,
      };
      if (select) {
        for (const { body } of select.all(repository, now - retentionMs)) {
          rows.push({ ...JSON.parse(body), repository });
        }
      }
    }
    const coverage = Object.values(observations);
    const lastSuccess = coverage.every((state) => state.lastSuccess !== null)
      ? Math.min(...coverage.map((state) => state.lastSuccess))
      : null;
    return {
      repositories,
      observations,
      lastSuccess,
      rows,
      fresh: coverage.every((state) => state.fresh),
      stale: coverage.some((state) => state.stale),
    };
  } finally {
    db.exec("COMMIT");
  }
}

export async function pollOnce(db, repository, read, clock = Date.now) {
  try {
    publish(db, repository, await read(clock()), clock());
  } catch (error) {
    db.prepare(
      "UPDATE repo_observation SET failed = 1 WHERE repository = ?",
    ).run(repository);
    throw error;
  }
}
