import { expect, it, vi } from "vitest";
import { GithubTransport } from "./transport";
import { readRepository } from "./repository-reads";
import { MemoryResponseCache } from "../cache/response-cache";

it("reuses completed exact-attempt jobs while freshly checking current source and replacement attempts", async () => {
  let now = Date.now(),
    attempt = 4;
  const observations: number[] = [],
    sha = "a".repeat(40);
  const send = vi.fn<typeof fetch>(async (input) => {
    const path = new URL(String(input)).pathname;
    if (path === "/repos/owner/repo")
      return Response.json({ full_name: "owner/repo", default_branch: "main" });
    if (path.endsWith("/commits/main")) return Response.json({ sha });
    if (path.endsWith("/pulls") || path.endsWith("/issues"))
      return Response.json([]);
    if (path.endsWith("/actions/runs"))
      return Response.json({
        workflow_runs: [
          {
            id: 7,
            workflow_id: 8,
            name: "CI",
            html_url: "https://github.com/owner/repo/actions/runs/7",
            head_sha: sha,
            head_branch: "main",
            run_attempt: attempt,
            status: "completed",
            conclusion: "failure",
            updated_at: new Date(now).toISOString(),
            pull_requests: [],
          },
        ],
      });
    if (path.endsWith(`/attempts/${attempt}/jobs`))
      return Response.json({
        jobs: [
          {
            id: attempt,
            name: "Build",
            status: "completed",
            conclusion: "failure",
          },
        ],
      });
    throw Error("Unexpected provider read: " + path);
  });
  const client = new GithubTransport(
    "fixture",
    new MemoryResponseCache(),
    send,
    () => now,
  );
  const read = () =>
    readRepository(
      client,
      { repository: "owner/repo" },
      new AbortController().signal,
      { force: true, onObservation: (time) => observations.push(time) },
      () => now,
    );
  try {
    await read();
    now += 120_000;
    observations.length = 0;
    const same = await read();
    expect(same.details[0]?.checks[0]?.description).toContain("Attempt 4");
    expect(
      send.mock.calls.filter(([url]) =>
        String(url).includes("/attempts/4/jobs"),
      ),
    ).toHaveLength(1);
    expect(
      send.mock.calls.filter(([url]) => String(url).includes("/commits/main")),
    ).toHaveLength(2);
    expect(observations.every((time) => time === now)).toBe(true);
    attempt = 5;
    const next = await read();
    expect(next.details[0]?.checks[0]?.description).toContain("Attempt 5");
    expect(
      send.mock.calls.filter(([url]) =>
        String(url).includes("/attempts/5/jobs"),
      ),
    ).toHaveLength(1);
  } finally {
    client.dispose();
    await client.drain();
  }
});
