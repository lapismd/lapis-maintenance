export const checkContextFields = `totalCount pageInfo { hasNextPage endCursor } nodes {
  __typename ... on CheckRun { id name status conclusion detailsUrl }
  ... on StatusContext { id context state targetUrl }
}`;

/** Retain only display metadata. Bind every page to the same immutable commit. */
export async function headCheckDetails(commit, head, repository, read, fail) {
  if (commit?.oid !== head || !commit.statusCheckRollup) return [];
  let page = commit.statusCheckRollup.contexts;
  if (!page) throw fail("github-check-coverage-unavailable");
  const expected = page.totalCount,
    seen = new Set(),
    cursors = new Set(),
    checks = [];
  for (let count = 0; count < 20; count++) {
    if (
      !Number.isSafeInteger(expected) ||
      expected < 0 ||
      !Array.isArray(page.nodes) ||
      page.totalCount !== expected ||
      typeof page.pageInfo?.hasNextPage !== "boolean"
    )
      throw fail("github-invalid-check-page");
    for (const check of page.nodes) {
      const run = check?.__typename === "CheckRun",
        status = check?.__typename === "StatusContext";
      const name = run ? check.name : check?.context;
      const state = run
        ? check.status === "COMPLETED"
          ? check.conclusion
          : "PENDING"
        : check?.state;
      const url = run ? check.detailsUrl : check?.targetUrl;
      if (
        (!run && !status) ||
        typeof check.id !== "string" ||
        seen.has(check.id) ||
        typeof name !== "string" ||
        !name ||
        name.length > 1000 ||
        typeof state !== "string"
      )
        throw fail("github-invalid-check");
      seen.add(check.id);
      checks.push({
        id: check.id,
        name,
        state,
        url: typeof url === "string" && /^https:\/\//.test(url) ? url : null,
      });
    }
    if (!page.pageInfo.hasNextPage) {
      if (checks.length !== expected) throw fail("github-partial-check-result");
      return checks;
    }
    const after = page.pageInfo.endCursor;
    if (!after || cursors.has(after) || !page.nodes.length)
      throw fail("github-invalid-check-cursor");
    cursors.add(after);
    const [owner, name] = repository.split("/");
    const data = await read({ owner, name, oid: head, after });
    if (
      data?.repository?.nameWithOwner?.toLowerCase() !== repository ||
      data.repository.object?.oid !== head
    )
      throw fail("github-check-head-changed");
    page = data.repository.object.statusCheckRollup?.contexts;
    if (!page) throw fail("github-check-coverage-unavailable");
  }
  throw fail("github-check-page-limit");
}
