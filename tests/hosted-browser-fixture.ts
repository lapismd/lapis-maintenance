import { vi, expect } from "vitest";
import { presentPull } from "../src/github/pull-presentation";
import { overviewOf } from "../src/github/review-mapping";
import type { GithubPull } from "../src/github/models";
export function hostedBrowserFixture() {
  const partition = `fixture-${crypto.randomUUID()}`;
  const repository = "lapismd/dependency-automation",
    sha = "a".repeat(40);
  const user = {
    id: 987654322,
    login: "maintainer",
    name: "Browser Maintainer",
    avatar_url: "",
    html_url: "https://github.com/maintainer",
  };
  const pr = {
    state: "open",
    number: 71,
    title: "Update verified dependency",
    body: "Reviewed release",
    user: { login: "automation" },
    node_id: "PR_test",
    draft: false,
    updated_at: new Date().toISOString(),
    head: { sha, ref: "update" },
    base: { ref: "main" },
    html_url: `https://github.com/${repository}/pull/71`,
    labels: [],
    mergeable: true,
    mergeable_state: "clean",
    auto_merge: null,
  } as GithubPull;
  const state = {
    populated: false,
    merged: false,
    signedOut: false,
    blockIdentity: undefined as Promise<void> | undefined,
    blockSnapshot: undefined as Promise<void> | undefined,
  };
  const detail = () =>
    presentPull(
      repository,
      pr,
      [
        {
          status: "fulfilled",
          value: [
            {
              id: 1,
              name: "CI",
              head_sha: sha,
              status: "completed",
              conclusion: "success",
            },
          ],
        },
        { status: "fulfilled", value: [] },
        { status: "fulfilled", value: [] },
      ],
      undefined,
      {
        login: user.login,
        repository: {
          full_name: repository,
          default_branch: "main",
          permissions: { push: true },
          allow_squash_merge: true,
          allow_auto_merge: true,
        },
      },
    );
  const snapshot = () => ({
    items: state.populated && !state.merged ? [detail().item] : [],
    repositories: [
      {
        repository,
        available: true,
        inventory: { pullRequests: true, workflows: true },
        actions: { branch: "main", sha, state: "passed", workflows: 1 },
      },
    ],
    fetchedAt: new Date().toISOString(),
  });
  const commands: Record<string, any>[] = [],
    reads: string[] = [];
  const native = globalThis.fetch.bind(globalThis);
  const send = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input, init) => {
      const url = new URL(String(input), location.href);
      expect(url.origin).not.toBe("https://api.github.com");
      if (url.pathname === "/api/session") {
        reads.push("session");
        await state.blockIdentity;
        return state.signedOut
          ? Response.json({ error: "Sign in" }, { status: 401 })
          : Response.json({
              user,
              csrf: "fixture-csrf",
              partition,
              repositories: [{ repository }],
            });
      }
      if (url.pathname === "/auth/signout") {
        state.signedOut = true;
        return new Response(null, { status: 204 });
      }
      if (url.pathname !== "/api/maintenance") return native(input, init);
      expect(new Headers(init?.headers).has("authorization")).toBe(false);
      expect(new Headers(init?.headers).get("x-csrf-token")).toBe(
        "fixture-csrf",
      );
      const body = JSON.parse(String(init?.body));
      reads.push(body.operation);
      if (body.operation === "command") {
        commands.push(body.command);
        const command = body.command.command ?? body.command;
        if (command.kind === "enable-auto-merge") {
          pr.auto_merge = {
            merge_method: "squash",
            enabled_by: { login: user.login },
          };
          return Response.json({
            status: "accepted",
            message: "GitHub enabled auto-merge",
          });
        }
        state.merged = true;
        return Response.json({
          status: "completed",
          message: "GitHub merged the displayed revision",
        });
      }
      if (body.operation === "report")
        return Response.json({
          state: "unavailable",
          reason: "Fixture report unavailable",
        });
      if (["details", "review"].includes(body.operation))
        await state.blockSnapshot;
      if (body.operation === "details") return Response.json(detail());
      if (body.operation === "review") {
        const d = detail();
        return Response.json(
          body.resource === "overview"
            ? overviewOf(d)
            : body.resource === "checks"
              ? d.checks
              : body.resource === "activity"
                ? { items: [] }
                : [],
        );
      }
      await state.blockSnapshot;
      return Response.json(snapshot());
    });
  return {
    partition,
    repository,
    sha,
    user,
    pr,
    state,
    detail,
    snapshot,
    commands,
    reads,
    restore: () => send.mockRestore(),
  };
}
