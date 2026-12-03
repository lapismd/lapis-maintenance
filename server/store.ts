import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { openMirror } from "./sync/mirror.mjs";
import { setRepositories } from "./sync/github.mjs";
import { activeRepository } from "../src/maintenance/retired-repositories";

/** Extends the existing mirror; never drops AutoCraft snapshots or ledgers. */
export function openStore(
  path = process.env.LAPIS_MIRROR_PATH ?? "/data/mirror.sqlite",
): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db: DatabaseSync = openMirror(path);
  db.exec(`CREATE TABLE IF NOT EXISTS maintenance_repositories (
    repository TEXT PRIMARY KEY, observed INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS maintenance_responses (
    partition TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL,
    touched INTEGER NOT NULL, bytes INTEGER NOT NULL, PRIMARY KEY(partition,key));
    CREATE TABLE IF NOT EXISTS maintenance_sync (
    repository TEXT PRIMARY KEY, observed INTEGER, failed INTEGER NOT NULL DEFAULT 0);`);
  // The pre-cutover scope stays visible until discovery completes successfully.
  if (!db.prepare("SELECT 1 FROM maintenance_repositories LIMIT 1").get())
    db.exec(`INSERT OR IGNORE INTO maintenance_repositories
      SELECT repository, COALESCE(last_success,0) FROM repo_observation`);
  hydrateRepositories(db);
  return db;
}
export function repositoryNames(db: DatabaseSync): string[] {
  return (
    db
      .prepare(
        "SELECT repository FROM maintenance_repositories ORDER BY repository",
      )
      .all() as { repository: string }[]
  )
    .map((row) => row.repository)
    .filter(activeRepository);
}
export function hydrateRepositories(db: DatabaseSync) {
  const names = repositoryNames(db);
  setRepositories(names);
  const insert = db.prepare(
    "INSERT OR IGNORE INTO repo_observation(repository) VALUES (?)",
  );
  for (const name of names) insert.run(name);
  return names;
}
export function saveRepositories(
  db: DatabaseSync,
  names: string[],
  now = Date.now(),
) {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec("DELETE FROM maintenance_repositories");
    const insert = db.prepare(
      "INSERT INTO maintenance_repositories VALUES (?,?)",
    );
    for (const name of names.filter(activeRepository)) insert.run(name, now);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  hydrateRepositories(db);
}
export function syncHealth(db: DatabaseSync, now = Date.now()) {
  const rows = db
    .prepare(
      `SELECT r.repository,s.observed,s.failed
    FROM maintenance_repositories r LEFT JOIN maintenance_sync s USING(repository)`,
    )
    .all();
  return {
    fresh:
      rows.length > 0 &&
      rows.every(
        (row) =>
          typeof row.observed === "number" &&
          !row.failed &&
          now - row.observed < 600_000 &&
          row.observed <= now + 60_000,
      ),
    repositories: rows.length,
  };
}
