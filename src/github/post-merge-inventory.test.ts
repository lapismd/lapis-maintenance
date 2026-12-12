import { expect, it, vi } from "vitest";
import { readRepository } from "./repository-reads";
import { GithubTransport } from "./transport";
import { MemoryResponseCache } from "../cache/response-cache";
import type { GithubRun } from "./models";
const head = "b".repeat(40),
  old = "a".repeat(40);
const run = (
  id: number,
  workflow: number,
  sha: string,
  conclusion: string,
  event = "push",
): GithubRun => ({
  id,
  workflow_id: workflow,
  name: workflow === 1 ? "CI" : "Release",
  display_title: "Merged update",
  head_sha: sha,
  head_branch: "main",
  event,
  run_attempt: 1,
  status: "completed",
  conclusion,
  updated_at: "2026-12-12T12:00:00Z",
  pull_requests: [],
  html_url: `https://github.com/o/r/actions/runs/${id}`,
});
async function read(history: GithubRun[], truncated = false) {
  const current = run(20, 1, head, "success");
  const send = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(String(input)),
      path = url.pathname;
    if (path === "/repos/o/r")
      return Response.json({
        default_branch: "main",
        permissions: { push: true },
      });
    if (path.endsWith("/pulls") || path.endsWith("/issues"))
      return Response.json([]);
    if (path.endsWith("/commits/main")) return Response.json({ sha: head });
    if (path.endsWith("/actions/runs")) {
      const branch = url.searchParams.get("branch");
      return Response.json(
        {
          workflow_runs: branch
            ? history
            : url.searchParams.has("head_sha")
              ? [current]
              : [],
        },
        {
          headers:
            branch && truncated
              ? {
                  link: '<https://api.github.com/repos/o/r/actions/runs?branch=main&page=2>; rel="next"',
                }
              : {},
        },
      );
    }
    if (path.endsWith("/jobs"))
      return Response.json({
        jobs: [
          {
            id: 1,
            name: "Publish",
            status: "completed",
            conclusion: "failure",
          },
        ],
      });
    throw Error(`Unexpected read ${path}`);
  });
  const client = new GithubTransport(
    "invented",
    new MemoryResponseCache(),
    send,
  );
  try {
    return {
      result: await readRepository(
        client,
        { repository: "o/r" },
        new AbortController().signal,
        {},
        Date.now,
        "maintainer",
      ),
      send,
    };
  } finally {
    client.dispose();
    await client.drain();
  }
}
it("keeps a failed post-merge release after an unrelated main advancement, without confusing PR or merge-group runs", async () => {
  const { result } = await read([
    run(19, 2, old, "failure"),
    run(21, 3, old, "failure", "pull_request"),
    run(22, 4, old, "failure", "merge_group"),
  ]);
  expect(result.coverage.available).toBe(true);
  expect(result.details).toHaveLength(1);
  expect(result.details[0]!.item).toMatchObject({
    id: "run:o/r:19",
    postMerge: {
      workflowId: 2,
      workflow: "Release",
      branch: "main",
      event: "push",
    },
  });
  expect(result.coverage.actions?.state).toBe("passed");
});
it("resolves a failure only after a newer successful result of that workflow", async () => {
  const { result } = await read([
    run(19, 2, old, "failure"),
    run(21, 2, head, "success"),
  ]);
  expect(result.coverage.available).toBe(true);
  expect(result.details).toEqual([]);
});
it("bounds default-branch history to one cached page and reports truncated coverage", async () => {
  const { result, send } = await read([run(19, 2, old, "failure")], true);
  expect(result.coverage.inventory?.workflows).toBe(true);
  expect(result.coverage.available).toBe(true);
  expect(result.coverage.postMerge?.complete).toBe(false);
  expect(result.coverage.postMerge?.reason).toMatch(/100|history/i);
  expect(
    send.mock.calls.filter(([url]) =>
      new URL(String(url)).searchParams.has("branch"),
    ),
  ).toHaveLength(1);
});
it("retires a superseded failure under partial history only with observed newer matching-workflow evidence", async () => {
  const { preserveUnverified } = await import("../maintenance/attention");
  const failed = (await read([run(19, 2, old, "failure")])).result;
  const newer = (await read([run(21, 2, head, "success")], true)).result;
  const snapshot = (result: typeof newer) => ({
    details: result.details,
    items: result.details.map((d) => d.item),
    repositories: [result.coverage],
    fetchedAt: "2026-12-12T12:00:00Z",
  });
  expect(preserveUnverified(snapshot(newer), snapshot(failed)).items).toEqual(
    [],
  );
  const unrelated = (await read([run(21, 3, head, "success")], true)).result;
  expect(
    preserveUnverified(snapshot(unrelated), snapshot(failed)).items,
  ).toHaveLength(1);
});
