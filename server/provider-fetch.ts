import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { GithubError } from "../src/github/transport";
/** Durable per-credential cooldown and aggregate request accounting, without secrets. */
export function providerFetch(
  db: DatabaseSync,
  token: string,
  source: string,
  send: typeof fetch = fetch,
): typeof fetch {
  db.exec(`CREATE TABLE IF NOT EXISTS maintenance_provider_usage (
    credential TEXT PRIMARY KEY, source TEXT NOT NULL, requests INTEGER NOT NULL,
    observed INTEGER NOT NULL, remaining INTEGER, reset INTEGER, blocked INTEGER NOT NULL DEFAULT 0);`);
  const credential = createHash("sha256").update(token).digest("hex");
  return async (input, init) => {
    const url = new URL(String(input));
    if (url.origin !== "https://api.github.com")
      throw new GithubError(400, "Unexpected provider origin.");
    const previous = db
      .prepare(
        "SELECT blocked FROM maintenance_provider_usage WHERE credential=?",
      )
      .get(credential);
    if (Number(previous?.blocked ?? 0) > Date.now())
      throw new GithubError(
        429,
        "GitHub requests are paused until the provider reset.",
        Number(previous!.blocked),
      );
    const response = await send(input, init);
    const remaining = response.headers.get("x-ratelimit-remaining");
    const reset = response.headers.get("x-ratelimit-reset");
    const retry = response.headers.get("retry-after");
    const blocked =
      (response.status === 403 || response.status === 429) &&
      (remaining === "0" || retry !== null)
        ? Math.max(
            Date.now() + 60_000,
            Number(reset ?? 0) * 1000,
            Date.now() + Number(retry ?? 0) * 1000,
          )
        : 0;
    db.prepare(
      `INSERT INTO maintenance_provider_usage VALUES (?,?,1,?,?,?,?)
      ON CONFLICT(credential) DO UPDATE SET source=excluded.source,requests=requests+1,
      observed=excluded.observed,remaining=excluded.remaining,reset=excluded.reset,blocked=MAX(blocked,excluded.blocked)`,
    ).run(
      credential,
      source,
      Date.now(),
      remaining === null ? null : Number(remaining),
      reset === null ? null : Number(reset) * 1000,
      blocked,
    );
    return response;
  };
}
