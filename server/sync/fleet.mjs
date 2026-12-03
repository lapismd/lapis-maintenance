import { repositories, PollError } from "./github.mjs";
import { checkContextFields, headCheckDetails } from "./github-checks.mjs";
import { presentChecks } from "./check-presentation.mjs";
const oid = (value) =>
  typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
export function fleetSchema(db) {
  db.exec(
    `CREATE TABLE IF NOT EXISTS fleet_observations(repository TEXT PRIMARY KEY, body TEXT, observed INTEGER, failed INTEGER NOT NULL DEFAULT 0, red_since INTEGER);`,
  );
}
export async function readFleetSnapshot(
  token,
  repository,
  now = Date.now(),
  send = fetch,
) {
  if (!token || !repositories.includes(repository))
    throw new PollError("github-fleet-not-admitted");
  const [owner, name] = repository.split("/");
  const read = async (query, variables = {}) => {
    const response = await send("https://api.github.com/graphql", {
      method: "POST",
      redirect: "error",
      headers: {
        authorization: "Bearer " + token,
        "content-type": "application/json",
        "user-agent": "lapis-autocraft",
      },
      body: JSON.stringify({ query, variables: { owner, name, ...variables } }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok)
      throw new PollError(
        "github-fleet-http-" + response.status,
        Number(response.headers.get("retry-after") ?? 0) * 1000 || 0,
      );
    const result = await response.json();
    if (
      result.errors?.length ||
      result.data?.repository?.nameWithOwner?.toLowerCase() !== repository
    )
      throw new PollError("github-fleet-coverage-unavailable");
    return result.data;
  };
  const data = await read(
    `query Fleet($owner:String!,$name:String!){repository(owner:$owner,name:$name){nameWithOwner defaultBranchRef{name target{oid ... on Commit{statusCheckRollup{contexts(first:100){${checkContextFields}}} history(first:50){nodes{oid committedDate parents(first:1){nodes{oid}} statusCheckRollup{state}}}}}}}}`,
  );
  const ref = data.repository.defaultBranchRef,
    commit = ref?.target;
  if (
    typeof ref?.name !== "string" ||
    !ref.name ||
    !oid(commit?.oid) ||
    !Array.isArray(commit.history?.nodes) ||
    commit.history.nodes.length > 50
  )
    throw new PollError("github-fleet-invalid-head");
  const checks = await headCheckDetails(
    commit,
    commit.oid,
    repository,
    (variables) =>
      read(
        `query FleetChecks($owner:String!,$name:String!,$oid:GitObjectID!,$after:String){repository(owner:$owner,name:$name){nameWithOwner object(oid:$oid){... on Commit{oid statusCheckRollup{contexts(first:100,after:$after){${checkContextFields}}}}}}}`,
        variables,
      ),
    (code) => new PollError(code),
  );
  const display = presentChecks(checks);
  const known = new Set([
    "SUCCESS",
    "FAILURE",
    "ERROR",
    "PENDING",
    "EXPECTED",
    "QUEUED",
    "IN_PROGRESS",
    "WAITING",
    "REQUESTED",
    "TIMED_OUT",
    "CANCELLED",
    "ACTION_REQUIRED",
    "STALE",
    "STARTUP_FAILURE",
    "SKIPPED",
    "NEUTRAL",
  ]);
  const state = checks.some((c) => !known.has(c.state))
    ? "unknown"
    : display.some((c) => c.state === "failing")
      ? "failing"
      : display.some((c) => c.state === "pending")
        ? "pending"
        : display.some((c) => c.state === "passing")
          ? "passing"
          : "none";
  const history = commit.history.nodes.map((c) => {
    if (!oid(c.oid) || !Number.isFinite(Date.parse(c.committedDate)))
      throw new PollError("github-fleet-invalid-history");
    return {
      head: c.oid,
      committedAt: c.committedDate,
      parent: c.parents?.nodes?.[0]?.oid ?? null,
      state: c.statusCheckRollup?.state ?? null,
    };
  });
  if (history.length && history[0].head !== commit.oid)
    throw new PollError("github-fleet-history-head-mismatch");
  let failureBoundary = null;
  if (state === "failing")
    for (let i = 0; i < history.length - 1; i++) {
      const a = history[i],
        b = history[i + 1];
      if (a.state !== "FAILURE" || a.parent !== b.head) break;
      if (b.state === "SUCCESS") {
        failureBoundary = { head: a.head, lastPassing: b.head };
        break;
      }
    }
  return {
    repository,
    branch: ref.name,
    head: commit.oid,
    state,
    checks,
    history,
    failureBoundary,
  };
}
export function publishFleet(db, row, now = Date.now()) {
  if (!repositories.includes(row.repository) || !oid(row.head))
    throw Error("Invalid fleet repository/head");
  db.prepare(
    `INSERT INTO fleet_observations VALUES (?,?,?,0,?) ON CONFLICT(repository) DO UPDATE SET body=excluded.body,observed=excluded.observed,failed=0,red_since=CASE WHEN excluded.red_since IS NULL THEN NULL ELSE COALESCE(fleet_observations.red_since,excluded.red_since) END`,
  ).run(
    row.repository,
    JSON.stringify(row),
    now,
    row.state === "failing" ? now : null,
  );
}
export function failFleet(db, repository) {
  if (!repositories.includes(repository))
    throw Error("Invalid fleet repository");
  db.prepare(
    "INSERT INTO fleet_observations(repository,failed) VALUES (?,1) ON CONFLICT(repository) DO UPDATE SET failed=1",
  ).run(repository);
}
export function fleetView(db, now = Date.now()) {
  const rows = repositories.map((repository) => {
    const saved = db
        .prepare("SELECT * FROM fleet_observations WHERE repository=?")
        .get(repository),
      data = saved?.body ? JSON.parse(saved.body) : {};
    const availability =
      !saved?.observed || saved.failed
        ? "unavailable"
        : now - saved.observed >= 600000 || saved.observed > now + 60000
          ? "stale"
          : "current";
    return {
      ...data,
      repository,
      availability,
      observedAt: saved?.observed ?? null,
      redSince: saved?.red_since ?? null,
      checks: presentChecks(data.checks ?? []),
    };
  });
  return {
    observedAt: now,
    complete: rows.every((r) => r.availability === "current"),
    rows,
  };
}
