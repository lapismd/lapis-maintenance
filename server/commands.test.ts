import { afterEach, expect, it } from "vitest";
import { openStore, saveRepositories } from "./store";
import { commandSchema, executeCommand, validateCommand } from "./commands";
import type { AuthSession } from "./auth-store";
import type { MaintenanceCommand } from "../src/maintenance/types";
const sha = "a".repeat(40),
  repository = "lapismd/example";
const session: AuthSession = {
  id: "fixture-session",
  user: {
    id: 1,
    login: "operator",
    name: "Fixture operator",
    avatar_url: "https://avatars.githubusercontent.com/u/1",
    html_url: "https://github.com/operator",
  },
  token: "fixture-user-token",
  csrf: "fixture",
  partition: "fixture",
};
const request = (): MaintenanceCommand => ({
  requestId: "fixture-1",
  repository,
  itemId: `pr:${repository}:3`,
  kind: "merge-pr",
  target: { kind: "pull-request", sha },
  inputs: { mergeMethod: "squash" },
});
const stores: ReturnType<typeof openStore>[] = [];
afterEach(() => {
  for (const db of stores.splice(0)) db.close();
});
function store() {
  const db = openStore(":memory:");
  saveRepositories(db, [repository]);
  commandSchema(db);
  stores.push(db);
  return db;
}
function provider(
  options: {
    head?: string;
    push?: boolean;
    uncertain?: boolean;
    checks?: string;
  } = {},
) {
  const writes: unknown[] = [];
  const send: typeof fetch = async (input, init) => {
    expect(new Headers(init?.headers).get("authorization")).toBe(
      "Bearer fixture-user-token",
    );
    const url = new URL(String(input));
    if (url.pathname.includes("/contents/config/repositories.json"))
      return Response.json({ repositories: [{ repository }] });
    if (url.pathname === `/repos/${repository}`)
      return Response.json({
        full_name: repository,
        default_branch: "main",
        archived: false,
        disabled: false,
        permissions: { push: options.push !== false },
        allow_squash_merge: true,
      });
    if (url.pathname === `/repos/${repository}/pulls/3`)
      return Response.json({
        number: 3,
        title: "Fixture PR",
        state: "open",
        draft: false,
        head: { sha: options.head ?? sha, ref: "feature" },
        base: { ref: "main", repo: { full_name: repository } },
        user: { login: "author" },
        html_url: `https://github.com/${repository}/pull/3`,
        updated_at: new Date().toISOString(),
        mergeable: true,
      });
    if (url.pathname.endsWith("/check-runs"))
      return Response.json({
        check_runs: [
          {
            id: 1,
            name: "CI",
            head_sha: options.head ?? sha,
            status: "completed",
            conclusion: options.checks ?? "success",
          },
        ],
      });
    if (url.pathname.endsWith("/statuses")) return Response.json([]);
    if (url.pathname.endsWith("/merge") && init?.method === "PUT") {
      writes.push(JSON.parse(String(init.body)));
      if (options.uncertain) throw new TypeError("Fixture connection lost");
      return Response.json({ merged: true });
    }
    throw Error("Unexpected provider request " + url.pathname);
  };
  return { send, writes };
}
it("freshly validates the displayed head as the user and deduplicates completed requests", async () => {
  const db = store(),
    github = provider(),
    signal = new AbortController().signal;
  const result = await executeCommand(
    db,
    session,
    validateCommand(request(), db),
    signal,
    github.send,
  );
  expect(result.status).toBe("completed");
  expect(github.writes).toEqual([{ sha, merge_method: "squash" }]);
  expect(
    await executeCommand(db, session, request(), signal, github.send),
  ).toEqual(result);
  expect(github.writes).toHaveLength(1);
  await expect(
    executeCommand(
      db,
      session,
      { ...request(), kind: "comment" },
      signal,
      github.send,
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it("rejects moved heads, removed permission and unmonitored targets before writes", async () => {
  for (const options of [
    { head: "b".repeat(40) },
    { push: false },
    { checks: "failure" },
    { checks: "cancelled" },
  ]) {
    const db = store(),
      github = provider(options);
    expect(
      (
        await executeCommand(
          db,
          session,
          request(),
          new AbortController().signal,
          github.send,
        )
      ).status,
    ).toBe("rejected");
    expect(github.writes).toHaveLength(0);
  }
  const db = store();
  expect(() =>
    validateCommand({ ...request(), repository: "lapismd/other" }, db),
  ).toThrow();
});
it("never replays uncertain or interrupted targets after server initialization", async () => {
  const db = store(),
    github = provider({ uncertain: true }),
    signal = new AbortController().signal;
  expect(
    (await executeCommand(db, session, request(), signal, github.send)).status,
  ).toBe("uncertain");
  commandSchema(db);
  expect(
    (await executeCommand(db, session, request(), signal, github.send)).status,
  ).toBe("uncertain");
  expect(
    (
      await executeCommand(
        db,
        session,
        { ...request(), requestId: "fixture-2" },
        signal,
        github.send,
      )
    ).status,
  ).toBe("rejected");
  expect(github.writes).toHaveLength(1);
});
