import { afterEach, expect, it, vi } from "vitest";
import { AuthStore } from "./auth-store";
import { Authentication } from "./auth";
import { BackgroundSync } from "./background-sync";
import { openStore, saveRepositories } from "./store";
import { allRepositories } from "./read-request";
import { HostedApi } from "../src/github/hosted-api";
import { HostedReadPort } from "../src/github/hosted-read-port";
import { HostedReviewPort } from "../src/github/hosted-resources";
import { MemoryResponseCache } from "../src/cache/response-cache";
import { ReviewController } from "../src/maintenance/review/controller.svelte";
import type {
  MaintenanceSnapshot,
  MaintenanceDetail,
} from "../src/maintenance/types";

const repository = "lapismd/example",
  sha = "a".repeat(40);
const user = {
  id: 9,
  login: "fixture",
  name: null,
  avatar_url: "",
  html_url: "",
};
const config = {
  origin: "https://fixture.example",
  clientId: "fixture",
  clientSecret: "fixture",
  login: user.login,
  githubId: user.id,
};
const cleanup: (() => void | Promise<void>)[] = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});

function detail(): MaintenanceDetail {
  return {
    item: {
      id: `pr:${repository}:1`,
      repository,
      kind: "pull-request",
      category: "dependency",
      title: "Update a dependency",
      number: 1,
      status: "running",
      updatedAt: new Date().toISOString(),
      url: `https://github.com/${repository}/pull/1`,
      reasons: [],
      target: { kind: "pull-request", sha },
      actions: [],
    },
    description: "Current source description",
    checks: [
      { id: "10", name: "Build", state: "running", description: "in progress" },
    ],
    checksComplete: true,
  };
}

it("shows a newly selected card's synchronized checks immediately without a selection request", async () => {
  const card = detail();
  const snapshot = {
    items: [card.item],
    details: [card],
    repositories: [{ repository, available: true }],
    fetchedAt: new Date().toISOString(),
  } as MaintenanceSnapshot;
  const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json(snapshot));
  const api = new HostedApi(send),
    cache = new MemoryResponseCache();
  const reader = new HostedReadPort(api, cache),
    port = new HostedReviewPort(api, reader, cache);
  const controller = new ReviewController([], port, {
    execute: async () => {
      throw Error("No command expected");
    },
  });
  cleanup.push(() => {
    controller.dispose();
    port.dispose();
  });
  await reader.readSnapshot(new AbortController().signal);
  send.mockImplementation(async () => {
    throw Error("Selection must use the synchronized snapshot");
  });
  expect(
    (await reader.readDetails(card.item.id, new AbortController().signal))
      .checks[0]?.name,
  ).toBe("Build");
  const selecting = controller.select(card.item.id);
  expect(controller.resources.checks.data?.map((c) => c.name)).toEqual([
    "Build",
  ]);
  await selecting;
  expect(controller.resources.checks.error).toBeUndefined();
  expect(send).toHaveBeenCalledTimes(1);
});

it("publishes unopened card checks and exact-attempt workflow jobs during background sync", async () => {
  const db = openStore(":memory:"),
    auth = new AuthStore(
      ":memory:",
      "fixture-session-key-at-least-32-characters",
    );
  cleanup.push(() => {
    auth.close();
    db.close();
  });
  saveRepositories(db, [repository]);
  const cookie = auth.create(user, "fixture"),
    session = auth.session(cookie)!;
  const pull = {
    number: 1,
    title: "Update a dependency",
    state: "open",
    draft: false,
    html_url: `https://github.com/${repository}/pull/1`,
    updated_at: new Date().toISOString(),
    head: { sha, ref: "dependency" },
    base: { ref: "main" },
    user: { login: "author" },
    requested_reviewers: [],
    labels: [],
  };
  const run = {
    id: 2,
    workflow_id: 3,
    name: "CI",
    display_title: "Update a dependency",
    html_url: `https://github.com/${repository}/actions/runs/2`,
    head_sha: sha,
    head_branch: "dependency",
    status: "in_progress",
    conclusion: null,
    run_attempt: 4,
    updated_at: pull.updated_at,
    pull_requests: [{ number: 1, head: { sha } }],
  };
  const send = vi.fn<typeof fetch>(async (input) => {
    const path = new URL(String(input)).pathname;
    if (path === "/user") return Response.json(user);
    if (path === `/repos/${repository}`)
      return Response.json({
        full_name: repository,
        default_branch: "main",
        permissions: { push: true },
      });
    if (path === "/graphql")
      return Response.json({
        data: {
          repository: {
            p0: {
              id: "PR_1",
              number: 1,
              title: pull.title,
              body: "Source description",
              url: pull.html_url,
              updatedAt: pull.updated_at,
              isDraft: false,
              headRefOid: sha,
              mergeable: "MERGEABLE",
              mergeStateStatus: "CLEAN",
              author: { login: "author" },
              commits: {
                nodes: [
                  {
                    commit: {
                      oid: sha,
                      statusCheckRollup: {
                        contexts: {
                          nodes: [
                            {
                              __typename: "CheckRun",
                              databaseId: 10,
                              name: "Build",
                              status: "IN_PROGRESS",
                              conclusion: null,
                            },
                          ],
                          pageInfo: { hasNextPage: false },
                        },
                      },
                    },
                  },
                ],
              },
              reviews: { nodes: [], pageInfo: { hasPreviousPage: false } },
            },
          },
        },
      });
    if (path.endsWith("/commits/main")) return Response.json({ sha });
    if (path.endsWith("/pulls")) return Response.json([pull]);
    if (path.endsWith("/issues")) return Response.json([]);
    if (path.endsWith("/actions/runs"))
      return Response.json({ workflow_runs: [run] });
    if (path.endsWith("/attempts/4/jobs"))
      return Response.json({
        jobs: [
          {
            id: 20,
            name: "Type check",
            status: "completed",
            conclusion: "success",
          },
        ],
      });
    throw Error("Unexpected provider read: " + path);
  });
  const worker = new BackgroundSync(
    db,
    new Authentication(auth, config, send),
    send,
  );
  cleanup.push(() => worker.close());
  await worker.tick();
  const value = worker.resources.read(
    session,
    { operation: "snapshot" },
    allRepositories,
  );
  expect(value.pending).toBe(false);
  const snapshot = (
    value as { value: MaintenanceSnapshot & { details: MaintenanceDetail[] } }
  ).value;
  expect(
    snapshot.details
      ?.find((d) => d.item.id === `pr:${repository}:1`)
      ?.checks.map((c) => c.name),
  ).toEqual(["Build"]);
  const count = send.mock.calls.length;
  for (const [id, name] of [
    [`pr:${repository}:1`, "Build"],
    [`run:${repository}:2`, "Type check"],
  ]) {
    const read = worker.resources.read(
      session,
      { operation: "review", id: id!, resource: "checks" },
      allRepositories,
    );
    expect(read).toMatchObject({
      pending: false,
      value: [expect.objectContaining({ name })],
    });
  }
  expect(send).toHaveBeenCalledTimes(count);
});
