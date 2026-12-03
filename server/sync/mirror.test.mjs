import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import {
  repositories,
  readSnapshot,
  retentionMs,
  setRepositories,
} from "./github.mjs";
import {
  freshnessMs,
  openMirror,
  pollOnce,
  publish,
  readState,
} from "./mirror.mjs";

setRepositories(["lapismd/lapis-maintenance", "lapismd/lapis-server"]);
const maintenance = "lapismd/lapis-maintenance";
const server = "lapismd/lapis-server";
const now = Date.parse("2026-11-22T12:00:00Z");
const head = "a".repeat(40);
const date = (time) => new Date(time).toISOString();
const node = (number, options = {}) => ({
  number,
  title: "PR #" + number,
  state: "OPEN",
  isDraft: false,
  headRefOid: head,
  updatedAt: date(now),
  closedAt: null,
  mergedAt: null,
  commits: {
    nodes: [
      {
        commit: {
          oid: head,
          statusCheckRollup: {
            state: "SUCCESS",
            contexts: {
              totalCount: 0,
              nodes: [],
              pageInfo: { hasNextPage: false },
            },
          },
        },
      },
    ],
  },
  ...options,
});
const page = (
  nodes,
  {
    cursor,
    total = nodes.length,
    nameWithOwner = "lapismd/lapis-maintenance",
  } = {},
) =>
  Response.json({
    data: {
      repository: {
        nameWithOwner,
        pullRequests: {
          nodes,
          totalCount: total,
          pageInfo: { hasNextPage: !!cursor, endCursor: cursor },
        },
      },
    },
  });

test("reads a fixed allowlist, follows pages, and binds checks to the exact head", async () => {
  const mocked = [
    page([node(5)], { cursor: "next", total: 2 }),
    page([node(4, { headRefOid: "b".repeat(40) })], { total: 2 }),
    page([
      node(3, { state: "MERGED", mergedAt: date(now - 1000) }),
      node(2, { state: "CLOSED", closedAt: date(now - retentionMs - 1000) }),
    ]),
  ];
  const calls = [];
  const rows = await readSnapshot(
    "test",
    maintenance,
    now,
    async (url, options) => {
      assert.equal(url, "https://api.github.com/graphql");
      assert.equal(options.redirect, "error");
      const { query, variables } = JSON.parse(options.body);
      assert.match(query, /^query PilotPulls/);
      assert.deepEqual(
        [variables.owner, variables.name],
        ["lapismd", "lapis-maintenance"],
      );
      assert.doesNotMatch(query, /mutation|storytold|comments/);
      calls.push(variables);
      return mocked.shift();
    },
  );
  assert.deepEqual(
    calls.map((x) => x.after),
    [null, "next", null],
  );
  assert.deepEqual(
    rows.map(({ number, checks }) => [number, checks]),
    [
      [5, "SUCCESS"],
      [4, null],
      [3, "SUCCESS"],
    ],
  );
});

test("partial, denied, unexpected owner and rate-limited reads fail closed", async () => {
  for (const response of [
    Response.json({ errors: [{ message: "partial" }], data: {} }),
    new Response("", { status: 403 }),
    page([], { nameWithOwner: "storytold/autocraft" }),
    page([node(5)], { total: 2 }),
  ])
    await assert.rejects(
      readSnapshot("test", maintenance, now, async () => response),
    );
  await assert.rejects(
    readSnapshot(
      "test",
      maintenance,
      now,
      async () =>
        new Response("", { status: 429, headers: { "retry-after": "900" } }),
    ),
    { message: "github-http-429", retryMs: 900_000 },
  );
});

test("failed polls retain complete state, age it, and recover without duplicates across restart", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "autocraft-spec-"));
  t.after(() => rmSync(directory, { recursive: true }));
  const path = join(directory, "mirror.sqlite");
  const db = openMirror(path);
  assert.equal(readState(db, now).fresh, false);
  const rows = [
    { number: 5, state: "OPEN" },
    { number: 4, state: "CLOSED", closedAt: date(now - retentionMs + 500) },
    { number: 3, state: "CLOSED", closedAt: date(now - retentionMs - 1000) },
  ];
  await pollOnce(
    db,
    maintenance,
    async () => rows,
    () => now,
  );
  await pollOnce(
    db,
    maintenance,
    async () => rows,
    () => now,
  );
  await assert.rejects(
    pollOnce(
      db,
      maintenance,
      async () => {
        throw new Error("partial");
      },
      () => now,
    ),
  );
  assert.throws(() => publish(db, maintenance, [rows[0], rows[0]], now));
  db.close();
  const reopened = openMirror(path);
  assert.deepEqual(
    readState(reopened, now).rows.map((row) => row.number),
    [5, 4],
  );
  assert.equal(readState(reopened, now + 1000).stale, true);
  assert.equal(readState(reopened, now + freshnessMs).fresh, false);
  assert.equal(readState(reopened, now + 1000).rows.length, 1);
  await pollOnce(
    reopened,
    maintenance,
    async () => [rows[0]],
    () => now + freshnessMs,
  );
  assert.equal(
    readState(reopened, now + freshnessMs).observations[maintenance].stale,
    false,
  );
  reopened.close();
});

test("migrates the old mirror and keeps same-numbered PRs and failures separate", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "autocraft-repos-"));
  t.after(() => rmSync(directory, { recursive: true }));
  const path = join(directory, "mirror.sqlite");
  const legacy = new DatabaseSync(path);
  legacy.exec(`CREATE TABLE pulls (number INTEGER PRIMARY KEY, body TEXT, closed_at INTEGER);
    CREATE TABLE observation (id INTEGER PRIMARY KEY, last_success INTEGER, failed INTEGER);
    INSERT INTO pulls VALUES (5, '{"number":5,"title":"Maintenance","state":"OPEN"}', NULL);`);
  legacy.prepare("INSERT INTO observation VALUES (1, ?, 0)").run(now);
  legacy.close();

  const db = openMirror(path);
  const rows = await readSnapshot(
    "test",
    server,
    now,
    async (_url, options) => {
      const { variables } = JSON.parse(options.body);
      assert.deepEqual(
        [variables.owner, variables.name],
        ["lapismd", "lapis-server"],
      );
      return page(
        variables.states.includes("OPEN") ? [node(5, { title: "Server" })] : [],
        { nameWithOwner: server },
      );
    },
  );
  publish(db, server, rows, now);
  assert.deepEqual(
    readState(db, now).rows.map((item) => [
      item.repository,
      item.number,
      item.title,
    ]),
    [
      [maintenance, 5, "Maintenance"],
      [server, 5, "Server"],
    ],
  );
  for (const repository of repositories.filter(
    (repo) => ![maintenance, server].includes(repo),
  )) {
    publish(db, repository, [], now);
  }
  assert.equal(readState(db, now).fresh, true);
  await assert.rejects(
    pollOnce(
      db,
      server,
      async () => {
        throw new Error("partial");
      },
      () => now,
    ),
  );
  db.close();

  const reopened = openMirror(path);
  t.after(() => reopened.close());
  const snapshot = readState(reopened, now);
  assert.equal(snapshot.stale, true);
  assert.equal(snapshot.observations[maintenance].stale, false);
  assert.equal(snapshot.observations[server].stale, true);
  assert.equal(snapshot.rows.length, 2);
  await assert.rejects(
    readSnapshot("test", "lapismd/other", now, () =>
      assert.fail("Unexpected GitHub request"),
    ),
  );
});

test("every discovered repository is mirrored without agent policy", async () => {
  const { repositoryByName } = await import("./github.mjs");
  const configured = [maintenance, server, "lapismd/.github"];
  setRepositories(configured);
  const db = openMirror(":memory:");
  try {
    for (const repository of configured) {
      assert.equal(repositoryByName.get(repository.split("/")[1]), repository);
      const rows = await readSnapshot(
        "fixture",
        repository,
        now,
        async (_url, options) => {
          const { variables } = JSON.parse(options.body);
          assert.equal(variables.owner + "/" + variables.name, repository);
          return page(variables.states.includes("OPEN") ? [node(7)] : [], {
            nameWithOwner: repository,
          });
        },
      );
      publish(db, repository, rows, now);
    }
    const snapshot = readState(db, now);
    assert.equal(snapshot.rows.length, configured.length);
    assert.equal(snapshot.fresh, true);
  } finally {
    db.close();
    setRepositories([maintenance, server]);
  }
});

test("mirrors individual GitHub checks and statuses at the exact PR head", async () => {
  const checks = {
    state: "FAILURE",
    contexts: {
      totalCount: 2,
      pageInfo: { hasNextPage: false, endCursor: null },
      nodes: [
        {
          id: "check1",
          __typename: "CheckRun",
          name: "Required Server CI",
          status: "COMPLETED",
          conclusion: "FAILURE",
          detailsUrl: "https://github.com/lapismd/lapis-server/actions/runs/1",
        },
        {
          id: "status1",
          __typename: "StatusContext",
          context: "external/acceptance",
          state: "SUCCESS",
          targetUrl: "https://example.test/check",
        },
      ],
    },
  };
  const rows = await readSnapshot(
    "test",
    server,
    now,
    async (_url, options) => {
      const { variables } = JSON.parse(options.body);
      return page(
        variables.states.includes("OPEN")
          ? [
              node(7, {
                commits: {
                  nodes: [{ commit: { oid: head, statusCheckRollup: checks } }],
                },
              }),
            ]
          : [],
        { nameWithOwner: server },
      );
    },
  );
  assert.deepEqual(
    rows[0].checkDetails?.map((c) => [c.name, c.state]),
    [
      ["Required Server CI", "FAILURE"],
      ["external/acceptance", "SUCCESS"],
    ],
  );
});

test("check pagination retains exact-head completeness and rejects a partial page", async () => {
  const { headCheckDetails } = await import("./github-checks.mjs");
  const context = (id) => ({
    id,
    __typename: "StatusContext",
    context: id,
    state: "SUCCESS",
  });
  const first = {
    oid: head,
    statusCheckRollup: {
      contexts: {
        totalCount: 2,
        nodes: [context("first")],
        pageInfo: { hasNextPage: true, endCursor: "next" },
      },
    },
  };
  let calls = 0;
  const read = async ({ oid, after }) => {
    calls++;
    assert.equal(oid, head);
    assert.equal(after, "next");
    return {
      repository: {
        nameWithOwner: server,
        object: {
          oid: head,
          statusCheckRollup: {
            contexts: {
              totalCount: 2,
              nodes: [context("second")],
              pageInfo: { hasNextPage: false },
            },
          },
        },
      },
    };
  };
  assert.equal(
    (
      await headCheckDetails(
        first,
        head,
        server,
        read,
        (code) => new Error(code),
      )
    ).length,
    2,
  );
  assert.equal(calls, 1);
  assert.deepEqual(
    await headCheckDetails(
      first,
      "b".repeat(40),
      server,
      () => assert.fail(),
      (code) => new Error(code),
    ),
    [],
  );
  first.statusCheckRollup.contexts.pageInfo.hasNextPage = false;
  await assert.rejects(
    headCheckDetails(first, head, server, read, (code) => new Error(code)),
    /partial/,
  );
});

test("check presentation preserves skipped and neutral conclusions without declaring success", async () => {
  const { presentChecks } = await import("./check-presentation.mjs");
  const rows = presentChecks(
    ["SKIPPED", "NEUTRAL", "CANCELLED", "TIMED_OUT", "PENDING"].map(
      (state) => ({ name: state, state }),
    ),
  );
  assert.deepEqual(
    rows.map((r) => r.state),
    ["none", "none", "failing", "failing", "pending"],
  );
  assert.deepEqual(
    rows.slice(0, 2).map((r) => r.label),
    ["Skipped", "Neutral"],
  );
});

test("retains real GitHub metadata and refuses truncated label/assignee coverage", async () => {
  const data = node(12, {
    author: { login: "fixture-author" },
    createdAt: date(now - 5000),
    labels: {
      nodes: [{ name: "dependencies" }],
      pageInfo: { hasNextPage: false },
    },
    assignees: {
      nodes: [{ login: "fixture-maintainer" }],
      pageInfo: { hasNextPage: false },
    },
  });
  let responses = [page([data]), page([])];
  const rows = await readSnapshot("fixture", maintenance, now, async () =>
    responses.shift(),
  );
  assert.equal(rows[0].author, "fixture-author");
  assert.deepEqual(rows[0].labels, ["dependencies"]);
  assert.deepEqual(rows[0].assignees, ["fixture-maintainer"]);
  assert.equal(rows[0].createdAt, data.createdAt);
  await assert.rejects(
    readSnapshot("fixture", maintenance, now, async () =>
      page([
        {
          ...data,
          labels: { ...data.labels, pageInfo: { hasNextPage: true } },
        },
      ]),
    ),
    /metadata-coverage/,
  );
});
