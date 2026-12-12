import { expect, it, vi } from "vitest";
import { presentPull, type PullReadResults } from "./pull-presentation";
import { overviewOf } from "./review-mapping";
import { readCommandTarget } from "./command-preflight";
import { GithubCommandPort } from "./command-port";
import { GithubWriteTransport } from "./write-transport";
import { GithubTransport } from "./transport";
import { MemoryResponseCache } from "../cache/response-cache";
import type { GithubCheck, GithubPull } from "./models";
const sha = "a".repeat(40),
  repository = "owner/repo";
const pull: GithubPull = {
  number: 7,
  node_id: "PR_one",
  title: "Update",
  state: "open",
  draft: false,
  user: { login: "author" },
  head: { sha, ref: "feature" },
  base: { ref: "main" },
  labels: [],
  updated_at: "2026-12-12T12:00:00Z",
  html_url: `https://github.com/${repository}/pull/7`,
};
const metadata = {
  full_name: repository,
  default_branch: "main",
  permissions: { push: true },
  allow_squash_merge: true,
  allow_auto_merge: true,
};
const check = (conclusion: string | null): GithubCheck => ({
  id: 1,
  name: "CI",
  head_sha: sha,
  status: conclusion ? "completed" : "in_progress",
  conclusion,
});
function detail(conclusion: string | null) {
  return presentPull(
    repository,
    pull,
    [
      { status: "fulfilled", value: [check(conclusion)] },
      { status: "fulfilled", value: [] },
      { status: "fulfilled", value: [] },
    ],
    undefined,
    { login: "maintainer", repository: metadata },
  );
}
it.each(["failure", "timed_out", "cancelled", null])(
  "blocks merge and auto-merge enable with %s checks, including old cached authority",
  (conclusion) => {
    const d = detail(conclusion);
    for (const kind of ["merge-pr", "enable-auto-merge"])
      expect(d.item.actions.find((a) => a.kind === kind)?.available).toBe(
        false,
      );
    d.reviewOverview = { ...overviewOf(d), canMerge: true };
    expect(overviewOf(d).canMerge).toBe(false);
  },
);
it.each(["merge-pr", "enable-auto-merge"] as const)(
  "fresh %s preflight reads checks and refuses a newly failing revision without writing",
  async (kind) => {
    const send = vi.fn<typeof fetch>(async (input) => {
      const path = new URL(String(input)).pathname;
      if (path.endsWith("/pulls/7")) return Response.json(pull);
      if (path === `/repos/${repository}`) return Response.json(metadata);
      if (path.endsWith("/check-runs"))
        return Response.json({ check_runs: [check("failure")] });
      if (path.endsWith("/statuses")) return Response.json([]);
      throw Error(`Unexpected request ${path}`);
    });
    const client = new GithubTransport(
      "invented",
      new MemoryResponseCache(),
      send,
    );
    const old = detail("success");
    const command = {
      requestId: "one",
      itemId: old.item.id,
      repository,
      target: old.item.target,
      kind,
      inputs: { mergeMethod: "squash" as const },
    };
    const reader = {
      readCommandTarget: () =>
        readCommandTarget(
          client,
          old.item,
          "maintainer",
          undefined,
          command,
          new AbortController().signal,
        ),
      readSnapshot: vi.fn(),
      readDetails: vi.fn(),
      refreshRepository: vi.fn(),
    };
    const writer = new GithubWriteTransport("invented", send);
    try {
      const result = await new GithubCommandPort(
        client,
        writer,
        reader,
      ).execute(command);
      expect(result.status).toBe("rejected");
      expect(
        send.mock.calls.some(([url]) => String(url).includes("check-runs")),
      ).toBe(true);
      expect(
        send.mock.calls.every(
          ([, init]) => !init?.method || init.method === "GET",
        ),
      ).toBe(true);
    } finally {
      client.dispose();
      await client.drain();
    }
  },
);
it("keeps cancelling auto-merge available with red checks, and refuses incomplete or absent merge evidence", () => {
  const d = detail("failure");
  const pr = { ...pull, auto_merge: { merge_method: "squash" as const } };
  const results: PullReadResults = [
    { status: "fulfilled" as const, value: [check("failure")] },
    { status: "fulfilled" as const, value: [] },
    { status: "fulfilled" as const, value: [] },
  ];
  const red = presentPull(repository, pr, [...results], undefined, {
    login: "maintainer",
    repository: metadata,
  });
  expect(
    red.item.actions.find((a) => a.kind === "disable-auto-merge")?.available,
  ).toBe(true);
  d.checks = [{ name: "CI", state: "passed" }];
  d.checksComplete = false;
  expect(overviewOf(d).canMerge).toBe(false);
  d.checksComplete = true;
  d.checks = [];
  expect(overviewOf(d).canMerge).toBe(false);
});
