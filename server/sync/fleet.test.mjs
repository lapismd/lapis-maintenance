import { setRepositories } from "./github.mjs";
setRepositories(["lapismd/lapis-maintenance", "lapismd/lapis-server"]);
import test from "node:test";
import assert from "node:assert/strict";
import {
  readFleetSnapshot,
  publishFleet,
  failFleet,
  fleetView,
} from "./fleet.mjs";
import { repositories } from "./github.mjs";
import { openMirror } from "./mirror.mjs";
const repo = "lapismd/lapis-maintenance",
  head = "a".repeat(40),
  old = "b".repeat(40),
  now = 1795480000000;
const check = (id, state = "SUCCESS") => ({
  __typename: "CheckRun",
  id,
  name: id,
  status: "COMPLETED",
  conclusion: state,
  detailsUrl: `https://github.com/${repo}/actions/runs/1`,
});
const contexts = (nodes, next = false) => ({
  nodes,
  totalCount: 2,
  pageInfo: { hasNextPage: next, endCursor: next ? "next" : null },
});
const commit = {
  oid: head,
  statusCheckRollup: { contexts: contexts([check("ci")], true) },
  history: {
    nodes: [
      {
        oid: head,
        committedDate: new Date(now - 1000).toISOString(),
        parents: { nodes: [{ oid: old }] },
        statusCheckRollup: { state: "FAILURE" },
      },
      {
        oid: old,
        committedDate: new Date(now - 2000).toISOString(),
        parents: { nodes: [] },
        statusCheckRollup: { state: "SUCCESS" },
      },
    ],
  },
};
test("fleet checks cover all immutable-head pages and retain failure evidence without inventing a culprit", async () => {
  const requests = [];
  const row = await readFleetSnapshot(
    "fixture",
    repo,
    now,
    async (_url, options) => {
      const { query, variables } = JSON.parse(options.body);
      requests.push(variables);
      assert.doesNotMatch(query, /mutation/);
      return Response.json({
        data: {
          repository: {
            nameWithOwner: repo,
            ...(requests.length === 1
              ? { defaultBranchRef: { name: "main", target: commit } }
              : {
                  object: {
                    oid: head,
                    statusCheckRollup: {
                      contexts: contexts([check("external", "FAILURE")]),
                    },
                  },
                }),
          },
        },
      });
    },
  );
  assert.equal(requests.length, 2);
  assert.equal(requests[1].oid, head);
  assert.equal(row.state, "failing");
  assert.equal(row.checks.length, 2);
  assert.equal(row.failureBoundary.head, head);
  assert.equal(row.failureBoundary.lastPassing, old);
  await assert.rejects(
    readFleetSnapshot("fixture", repo, now, async () =>
      Response.json({ errors: [{ message: "denied" }] }),
    ),
  );
});
test("fleet retains last good observation on errors and reports missing, stale and skipped separately", () => {
  const db = openMirror(":memory:");
  try {
    assert.equal(fleetView(db, now).rows.length, repositories.length);
    assert.equal(
      fleetView(db, now).rows.find((r) => r.repository === repo).availability,
      "unavailable",
    );
    publishFleet(
      db,
      {
        repository: repo,
        branch: "main",
        head,
        state: "failing",
        checks: [],
        history: [],
        failureBoundary: null,
      },
      now,
    );
    publishFleet(
      db,
      {
        repository: repo,
        branch: "main",
        head: old,
        state: "failing",
        checks: [],
        history: [],
        failureBoundary: null,
      },
      now + 1000,
    );
    assert.equal(
      fleetView(db, now + 1000).rows.find((r) => r.repository === repo)
        .redSince,
      now,
    );
    failFleet(db, repo);
    const retained = fleetView(db, now + 2000).rows.find(
      (r) => r.repository === repo,
    );
    assert.equal(retained.availability, "unavailable");
    assert.equal(retained.head, old);
    publishFleet(
      db,
      {
        repository: repo,
        branch: "main",
        head,
        state: "none",
        checks: [{ state: "SKIPPED" }],
        history: [],
      },
      now + 3000,
    );
    assert.equal(
      fleetView(db, now + 3000).rows.find((r) => r.repository === repo)
        .redSince,
      null,
    );
    assert.equal(
      fleetView(db, now + 900000).rows.find((r) => r.repository === repo)
        .availability,
      "stale",
    );
  } finally {
    db.close();
  }
});
