import { expect, it } from "vitest";
import { openStore, saveRepositories } from "./store";
import { SqliteCache } from "./cache";
import { GithubTransport } from "../src/github/transport";
import { readRepository } from "../src/github/repository-reads";
import { ProviderWorkspace } from "./runtime";
import type { AuthSession } from "./auth-store";
it("rebuilds an account inventory from shared provider facts while independently reading account permissions", async () => {
  const db = openStore(":memory:");
  saveRepositories(db, ["lapismd/example", "lapismd/dependency-automation"]);
  const root = "/repos/lapismd/example";
  const paths: string[] = [];
  const send: typeof fetch = async (input) => {
    const path = new URL(String(input)).pathname;
    paths.push(path);
    if (path === root || path === "/repos/lapismd/dependency-automation")
      return Response.json({
        full_name: "lapismd/example",
        default_branch: "main",
        permissions: { push: false },
      });
    if (path.endsWith("/repositories.json"))
      return Response.json({ repositories: [] });
    if (path.endsWith("/pulls") || path.endsWith("/issues"))
      return Response.json([]);
    if (path.includes("/commits/"))
      return Response.json({ sha: "a".repeat(40) });
    if (path.endsWith("/actions/runs"))
      return Response.json({ workflow_runs: [] });
    throw Error("Unexpected inventory path " + path);
  };
  const client = new GithubTransport(
    "mirror-fixture",
    new SqliteCache(db, "mirror"),
    send,
  );
  const account = new ProviderWorkspace(
    db,
    {
      token: "account-fixture",
      partition: "fixture",
      user: { login: "fixture" },
    } as AuthSession,
    send,
  );
  try {
    for (const repository of [
      "lapismd/example",
      "lapismd/dependency-automation",
    ])
      await readRepository(
        client,
        { repository },
        new AbortController().signal,
        { force: true },
        Date.now,
      );
    await client.read(
      "/repos/lapismd/dependency-automation/contents/config/repositories.json",
      new AbortController().signal,
      { accept: "application/vnd.github.raw+json" },
    );
    await client.drain();
    paths.length = 0;
    const snapshot = await account.readSnapshot(new AbortController().signal);
    expect(snapshot.repositories.every((row) => row.available)).toBe(true);
    expect(paths.toSorted()).toEqual(
      [root, "/repos/lapismd/dependency-automation"].toSorted(),
    );
    paths.length = 0;
    await account.readSnapshot(new AbortController().signal);
    expect(paths).toEqual([]);
  } finally {
    client.dispose();
    await client.drain();
    await account.close();
    db.close();
  }
});
it("reuses recent account permission observations across collectors without sliding their validation time", async () => {
  const db = openStore(":memory:");
  saveRepositories(db, ["lapismd/example"]);
  let now = Date.now(),
    calls = 0;
  const session = {
    token: "account-fixture",
    partition: "authority-fixture",
    user: { login: "fixture" },
  } as AuthSession;
  const send: typeof fetch = async () => {
    calls++;
    return Response.json({
      full_name: "lapismd/example",
      default_branch: "main",
      permissions: { push: true },
    });
  };
  try {
    for (const elapsed of [0, 30_000, 30_001]) {
      now += elapsed;
      const account = new ProviderWorkspace(
        db,
        session,
        send,
        { additions: [], exclusions: [] },
        () => now,
      );
      try {
        await account.authorize(
          "lapismd/example",
          new AbortController().signal,
        );
      } finally {
        await account.close();
      }
    }
    expect(calls).toBe(2);
  } finally {
    db.close();
  }
});
