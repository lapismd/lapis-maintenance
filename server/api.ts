import type { IncomingMessage, ServerResponse } from "node:http";
import type { DatabaseSync } from "node:sqlite";
import type { RepositorySelection } from "../src/github/models";
import type { ActivityQuery } from "../src/maintenance/activity/types";
import type {
  DispatchRef,
  DispatchWorkflow,
} from "../src/maintenance/dispatch/types";
import type { ReviewResource } from "../src/maintenance/review/types";
import { validRepository } from "../src/github/models";
import { ProviderWorkspace, itemRepository } from "./runtime";
import { Authentication } from "./auth";
import { body, json, HttpError } from "./http";
import { repositoryNames } from "./store";
import { validateCommand, executeCommand } from "./commands";
import { SqliteCache } from "./cache";

function selection(value: unknown): RepositorySelection {
  const row = value as RepositorySelection;
  if (
    !row ||
    ![row.additions, row.exclusions].every(
      (list) =>
        Array.isArray(list) &&
        list.length <= 500 &&
        list.every(
          (name) =>
            typeof name === "string" &&
            validRepository(name) &&
            name.startsWith("lapismd/"),
        ),
    )
  )
    throw new HttpError(400, "Invalid repository selection.");
  return {
    additions: [...new Set(row.additions)].sort(),
    exclusions: [...new Set(row.exclusions)].sort(),
  };
}
export class MaintenanceApi {
  private workspaces = new Map<
    string,
    { value: ProviderWorkspace; used: number; active: number }
  >();
  constructor(
    private db: DatabaseSync,
    private auth: Authentication,
    private send: typeof fetch = fetch,
  ) {}
  async handle(
    request: IncomingMessage,
    response: ServerResponse,
    url: URL,
    signal: AbortSignal,
  ) {
    if (!url.pathname.startsWith("/api/")) return false;
    const session = this.auth.require(request);
    if (url.pathname === "/api/session" && request.method === "GET") {
      const user = await this.auth.identity(session);
      json(response, 200, {
        user,
        csrf: session.csrf,
        partition: session.partition,
        repositories: repositoryNames(this.db).map((repository) => ({
          repository,
        })),
      });
      return true;
    }
    if (url.pathname !== "/api/maintenance" || request.method !== "POST")
      throw new HttpError(404, "Not found.");
    this.auth.csrf(request, session);
    const input = await body(request);
    if (input.operation === "command") {
      const command = validateCommand(input.command, this.db);
      const result = await executeCommand(
        this.db,
        session,
        command,
        signal,
        this.send,
      );
      // Derived action and inventory caches must not mask an accepted remote change.
      await new SqliteCache(this.db, "account:" + session.partition).clear();
      json(response, 200, result);
      return true;
    }
    if (
      ![
        "snapshot",
        "refresh",
        "details",
        "report",
        "review",
        "activity",
        "dispatch-discover",
        "dispatch-target",
      ].includes(input.operation)
    )
      throw new HttpError(400, "Unknown Maintenance operation.");
    const scope = selection(input.selection);
    for (const repository of scope.additions)
      if (!repositoryNames(this.db).includes(repository))
        throw new HttpError(
          403,
          "Only monitored repositories can be selected.",
        );
    const key = session.id + ":" + JSON.stringify(scope);
    let runtime = this.workspaces.get(key);
    if (!runtime) {
      if (this.workspaces.size >= 8) {
        const oldest = [...this.workspaces.entries()]
          .filter(([, row]) => row.active === 0)
          .sort((a, b) => a[1].used - b[1].used)[0];
        if (!oldest)
          throw new HttpError(
            429,
            "Too many active workspace requests. Retry shortly.",
          );
        this.workspaces.delete(oldest[0]);
        await oldest[1].value.close();
      }
      runtime = {
        value: new ProviderWorkspace(this.db, session, this.send, scope),
        used: Date.now(),
        active: 0,
      };
      this.workspaces.set(key, runtime);
    }
    runtime.used = Date.now();
    const workspace = runtime.value;
    let result: unknown;
    runtime.active++;
    try {
      switch (input.operation) {
        case "snapshot":
          result = await workspace.readSnapshot(signal, input.force === true);
          break;
        case "refresh":
          await workspace.authorize(String(input.repository), signal);
          result = await workspace.refresh(String(input.repository), signal);
          break;
        case "details":
          result = await workspace.detail(
            String(input.id),
            signal,
            input.fresh === true,
          );
          break;
        case "report":
          await workspace.authorize("lapismd/dependency-automation", signal);
          result = await workspace.reader.readCoordinatorReport(signal, {
            force: input.force === true,
          });
          break;
        case "review": {
          if (
            !["overview", "checks", "approvals", "activity"].includes(
              input.resource,
            )
          )
            throw new HttpError(400, "Unknown review resource.");
          await workspace.authorize(itemRepository(String(input.id)), signal);
          result = await workspace.review.read(
            String(input.id),
            input.resource as ReviewResource,
            signal,
            {
              force: input.force === true,
              cursor:
                typeof input.cursor === "string" ? input.cursor : undefined,
            },
          );
          break;
        }
        case "activity": {
          const query = input.query as ActivityQuery;
          if (
            !query ||
            typeof query.search !== "string" ||
            query.search.length > 4000 ||
            ![query.repositories, query.statuses, query.kinds].every(
              (list) =>
                Array.isArray(list) &&
                list.length <= 500 &&
                list.every((v) => typeof v === "string"),
            ) ||
            (input.cursor !== undefined &&
              (typeof input.cursor !== "string" ||
                input.cursor.length > 32_000))
          )
            throw new HttpError(400, "Invalid activity request.");
          for (const repository of query.repositories)
            await workspace.authorize(repository, signal);
          result = await workspace.activityPage(
            query,
            input.cursor,
            signal,
            input.force === true,
          );
          break;
        }
        case "dispatch-discover":
          await workspace.authorize(String(input.repository), signal);
          result = await workspace.dispatch.discover(
            String(input.repository),
            signal,
          );
          break;
        case "dispatch-target":
          if (
            !input.workflow ||
            !Number.isSafeInteger(input.workflow.id) ||
            input.workflow.id < 1 ||
            !input.ref ||
            typeof input.ref.ref !== "string" ||
            !/^refs\/(heads|tags)\/.+/.test(input.ref.ref) ||
            typeof input.ref.sha !== "string" ||
            !/^[a-f0-9]{40,64}$/.test(input.ref.sha)
          )
            throw new HttpError(400, "Choose a workflow and ref.");
          await workspace.authorize(String(input.repository), signal);
          result = await workspace.dispatch.target(
            String(input.repository),
            input.workflow as DispatchWorkflow,
            input.ref as DispatchRef,
            signal,
          );
          break;
        default:
          throw new HttpError(400, "Unknown Maintenance operation.");
      }
      json(response, 200, result);
      return true;
    } finally {
      runtime.active--;
      for (const [old, entry] of this.workspaces)
        if (
          old !== key &&
          entry.active === 0 &&
          Date.now() - entry.used > 900_000
        ) {
          this.workspaces.delete(old);
          await entry.value.close();
        }
    }
  }
  async endSession(id: string) {
    for (const [key, entry] of this.workspaces)
      if (key.startsWith(id + ":")) {
        this.workspaces.delete(key);
        await entry.value.close();
      }
  }
  async close() {
    await Promise.allSettled(
      [...this.workspaces.values()].map((row) => row.value.close()),
    );
    this.workspaces.clear();
  }
}
