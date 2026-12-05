import { providerFetch } from "../provider-fetch";
import { SyncSchedule } from "../sync-schedule";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { openStore, hydrateRepositories } from "../store";
import { SqliteCache } from "../cache";
import { discoverScope } from "../discovery";
import { GithubTransport } from "../../src/github/transport";
import { readRepository } from "../../src/github/repository-reads";
import { readSnapshot, PollError } from "./github.mjs";
import { pollOnce } from "./mirror.mjs";
import { readFleetSnapshot, publishFleet, failFleet } from "./fleet.mjs";

/** Retains AutoCraft's repository isolation, atomic publication and independent backoff. */
export async function runPoller(signal: AbortSignal) {
  const token = process.env.LAPIS_GITHUB_READ_TOKEN;
  if (!token) throw new Error("LAPIS_GITHUB_READ_TOKEN is required.");
  const db = openStore(),
    cache = new SqliteCache(db, "mirror");
  const schedule = new SyncSchedule(db);
  let discovered = 0;
  const send = providerFetch(db, token, "mirror", (input, init) =>
    fetch(input, {
      ...init,
      signal: AbortSignal.any([signal, ...(init?.signal ? [init.signal] : [])]),
    }),
  );
  const client = new GithubTransport(token, cache, send);
  try {
    while (!signal.aborted) {
      const started = Date.now();
      if (
        started - discovered >= 900_000 &&
        schedule.pausedUntil() <= started
      ) {
        discovered = started;
        try {
          await discoverScope(db, client, signal);
          discovered = started;
        } catch {
          signal.throwIfAborted();
          console.warn(
            "Repository discovery unavailable; retaining the last complete scope.",
          );
        }
      }
      const repositories = schedule.due(hydrateRepositories(db));
      let next = 0;
      await Promise.all(
        Array.from({ length: Math.min(2, repositories.length) }, async () => {
          while (next < repositories.length && !signal.aborted) {
            const repository = repositories[next++]!;
            if (schedule.pausedUntil() > Date.now()) break;
            const generation = schedule.generation(repository);
            let failed = false;
            let retryAt = 0;
            const unavailable = (error: unknown) => {
              failed = true;
              if (error instanceof PollError)
                retryAt = Math.max(retryAt, Date.now() + error.retryMs);
              else if (
                error instanceof Error &&
                "retryAt" in error &&
                typeof error.retryAt === "number"
              )
                retryAt = Math.max(retryAt, error.retryAt);
              if (retryAt > Date.now()) schedule.pause(retryAt);
            };
            // PR history, default branch and maintenance inventory establish coverage independently.
            try {
              await pollOnce(db, repository, (now: number) =>
                readSnapshot(token, repository, now, send),
              );
            } catch (error) {
              unavailable(error);
            }
            if (retryAt <= Date.now())
              try {
                publishFleet(
                  db,
                  await readFleetSnapshot(token, repository, Date.now(), send),
                );
              } catch (error) {
                failFleet(db, repository);
                unavailable(error);
              }
            if (retryAt <= Date.now())
              try {
                const result = await readRepository(
                  client,
                  { repository },
                  signal,
                  { force: true },
                  Date.now,
                );
                await client.drain();
                const complete =
                  result.coverage.inventory?.pullRequests &&
                  result.coverage.inventory?.workflows;
                db.prepare(
                  `INSERT INTO maintenance_sync VALUES (?,?,?) ON CONFLICT(repository)
              DO UPDATE SET observed=CASE WHEN excluded.failed=0 THEN excluded.observed ELSE maintenance_sync.observed END,failed=excluded.failed`,
                ).run(repository, Date.now(), complete && !failed ? 0 : 1);
                if (!complete) failed = true;
              } catch (error) {
                unavailable(error);
                db.prepare(
                  "INSERT INTO maintenance_sync(repository,failed) VALUES (?,1) ON CONFLICT(repository) DO UPDATE SET failed=1",
                ).run(repository);
              }
            if (signal.aborted) break;
            schedule.finish(repository, generation, !failed, retryAt);
            if (failed) {
              db.prepare(
                "INSERT INTO maintenance_sync(repository,failed) VALUES (?,1) ON CONFLICT(repository) DO UPDATE SET failed=1",
              ).run(repository);
              console.warn(
                "GitHub refresh retained prior evidence:",
                repository,
                retryAt
                  ? `retry after ${new Date(retryAt).toISOString()}`
                  : "repository backoff",
              );
            } else console.info("GitHub snapshot refreshed:", repository);
          }
        }),
      );
      cache.prune();
      await sleep(2000, undefined, {
        signal,
      });
    }
  } finally {
    client.dispose();
    await client.drain();
    db.close();
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const abort = new AbortController();
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => abort.abort());
  await runPoller(abort.signal).catch((error) => {
    if (!abort.signal.aborted) {
      console.error("GitHub sync stopped.");
      process.exitCode = 1;
    }
  });
}
