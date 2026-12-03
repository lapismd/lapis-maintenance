import { checkContextFields, headCheckDetails } from "./github-checks.mjs";

// Discovery is monitoring-only; command authority belongs to the signed-in user.
export let repositories = [];
export const repositoryByName = new Map();
export function setRepositories(names) {
  repositories = [...new Set(names)].sort();
  repositoryByName.clear();
  for (const repo of repositories)
    repositoryByName.set(repo.split("/")[1], repo);
}
export const retentionMs = 30 * 24 * 60 * 60 * 1000;
const query = `query PilotPulls($states: [PullRequestState!]!, $after: String, $owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    nameWithOwner
    pullRequests(states: $states, first: 50, after: $after,
      orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        number title state isDraft createdAt updatedAt closedAt mergedAt headRefOid
        author { login }
        labels(first:100) { nodes { name } pageInfo { hasNextPage } }
        assignees(first:100) { nodes { login } pageInfo { hasNextPage } }
        commits(last: 1) { nodes { commit { oid statusCheckRollup { state contexts(first: 100) { ${checkContextFields} } } } } }
      }
    }
  }
}`;

export class PollError extends Error {
  constructor(code, retryMs = 0) {
    super(code);
    this.retryMs = retryMs;
  }
}

function retryDelay(response) {
  const retry = response.headers.get("retry-after");
  const reset = response.headers.get("x-ratelimit-reset");
  if (retry && /^\d+$/.test(retry)) return Number(retry) * 1000;
  if (retry && Number.isFinite(Date.parse(retry)))
    return Math.max(0, Date.parse(retry) - Date.now());
  if (
    reset &&
    /^\d+$/.test(reset) &&
    response.headers.get("x-ratelimit-remaining") === "0"
  ) {
    return Math.max(0, Number(reset) * 1000 - Date.now());
  }
  return 0;
}

async function readPage(token, repository, variables, send) {
  const [owner, name] = repository.split("/");
  const response = await send("https://api.github.com/graphql", {
    method: "POST",
    redirect: "error",
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
      "user-agent": "lapis-autocraft",
    },
    body: JSON.stringify({ query, variables: { ...variables, owner, name } }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok)
    throw new PollError("github-http-" + response.status, retryDelay(response));
  const { data, errors } = await response.json();
  const repo = data?.repository;
  if (errors?.length || repo?.nameWithOwner?.toLowerCase() !== repository) {
    throw new PollError("github-coverage-unavailable", retryDelay(response));
  }
  const page = repo.pullRequests;
  if (
    !Array.isArray(page?.nodes) ||
    typeof page.pageInfo?.hasNextPage !== "boolean" ||
    !Number.isSafeInteger(page.totalCount) ||
    page.totalCount < 0
  ) {
    throw new PollError("github-invalid-page");
  }
  return page;
}

function convert(node, states) {
  if (
    !node ||
    !Number.isSafeInteger(node.number) ||
    node.number <= 0 ||
    typeof node.title !== "string" ||
    !states.includes(node.state) ||
    typeof node.isDraft !== "boolean" ||
    !/^[a-f0-9]{40}$/.test(node.headRefOid) ||
    !Number.isFinite(Date.parse(node.updatedAt))
  )
    throw new PollError("github-invalid-pr");
  const closedAt = node.mergedAt ?? node.closedAt ?? null;
  if (node.state !== "OPEN" && !Number.isFinite(Date.parse(closedAt))) {
    throw new PollError("github-invalid-close-time");
  }
  if (
    node.labels?.pageInfo?.hasNextPage ||
    node.assignees?.pageInfo?.hasNextPage
  )
    throw new PollError("github-metadata-coverage-unavailable");
  const commit = node.commits?.nodes?.at(-1)?.commit;
  const check =
    commit?.oid === node.headRefOid ? commit.statusCheckRollup?.state : null;
  return {
    number: node.number,
    title: node.title,
    author: node.author?.login ?? null,
    createdAt: node.createdAt ?? null,
    labels: (node.labels?.nodes ?? []).map((r) => r.name),
    assignees: (node.assignees?.nodes ?? []).map((r) => r.login),
    state: node.state,
    draft: node.isDraft,
    head: node.headRefOid,
    updatedAt: node.updatedAt,
    closedAt,
    checks: ["SUCCESS", "FAILURE", "PENDING", "EXPECTED", "ERROR"].includes(
      check,
    )
      ? check
      : null,
  };
}

async function readPulls(token, repository, states, now, send) {
  const result = new Map();
  const cursors = new Set();
  let after = null;
  let total;
  const cutoff = now - retentionMs;
  for (let count = 0; count < 100; count++) {
    const page = await readPage(token, repository, { states, after }, send);
    total ??= page.totalCount;
    if (total !== page.totalCount) throw new PollError("github-state-changed");
    const rows = [];
    for (const node of page.nodes) {
      const row = convert(node, states);
      row.checkDetails = await headCheckDetails(
        node.commits?.nodes?.at(-1)?.commit,
        row.head,
        repository,
        async (variables) => {
          const query = `query HeadChecks($owner:String!, $name:String!, $oid:GitObjectID!, $after:String) {
            repository(owner:$owner,name:$name) { nameWithOwner object(oid:$oid) { ... on Commit {
              oid statusCheckRollup { contexts(first:100,after:$after) { ${checkContextFields} } }
            } } } }`;
          const response = await send("https://api.github.com/graphql", {
            method: "POST",
            redirect: "error",
            headers: {
              authorization: "Bearer " + token,
              "content-type": "application/json",
              "user-agent": "lapis-autocraft",
            },
            body: JSON.stringify({ query, variables }),
            signal: AbortSignal.timeout(20_000),
          });
          if (!response.ok)
            throw new PollError(
              "github-http-" + response.status,
              retryDelay(response),
            );
          const result = await response.json();
          if (result.errors?.length)
            throw new PollError("github-check-coverage-unavailable");
          return result.data;
        },
        (code) => new PollError(code),
      );
      rows.push(row);
    }
    for (const row of rows) {
      if (result.has(row.number))
        throw new PollError("github-inconsistent-pagination");
      result.set(row.number, row);
    }
    const oldest = rows.at(-1);
    if (!page.pageInfo.hasNextPage && result.size !== total)
      throw new PollError("github-partial-result");
    if (
      !page.pageInfo.hasNextPage ||
      (states[0] !== "OPEN" && oldest && Date.parse(oldest.updatedAt) < cutoff)
    ) {
      return [...result.values()].filter(
        (row) => row.state === "OPEN" || Date.parse(row.closedAt) >= cutoff,
      );
    }
    after = page.pageInfo.endCursor;
    if (!after || cursors.has(after) || !rows.length)
      throw new PollError("github-invalid-cursor");
    cursors.add(after);
  }
  throw new PollError("github-page-limit");
}

export async function readSnapshot(token, repository, now, send = fetch) {
  if (!token) throw new PollError("github-credential-missing");
  if (!repositories.includes(repository))
    throw new PollError("github-repository-not-tracked");
  const open = await readPulls(token, repository, ["OPEN"], now, send);
  const closed = await readPulls(
    token,
    repository,
    ["CLOSED", "MERGED"],
    now,
    send,
  );
  const ids = new Set(open.map((row) => row.number));
  if (closed.some((row) => ids.has(row.number)))
    throw new PollError("github-state-changed");
  return [...open, ...closed];
}
