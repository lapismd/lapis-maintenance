import type { IncomingMessage, ServerResponse } from "node:http";
import type { DatabaseSync } from "node:sqlite";
import type { AuthSession } from "./auth-store";
import { Authentication } from "./auth";
import { body, json, HttpError } from "./http";
import { validateCommand, executeCommand } from "./commands";
import { parseDisplayRead } from "./read-request";
import { SyncedResources } from "./synced-resources";
import type { MaintenanceSnapshot } from "../src/maintenance/types";

/** Display routes have no provider adapter. Only the explicit command branch has network authority. */
export class MaintenanceApi {
  readonly resources: SyncedResources;
  constructor(
    private db: DatabaseSync,
    private auth: Authentication,
    private send: typeof fetch = fetch,
    private requestRefresh: (
      session: AuthSession,
      repository: string,
    ) => void = () => {},
  ) {
    this.resources = new SyncedResources(db);
  }
  async handle(
    request: IncomingMessage,
    response: ServerResponse,
    url: URL,
    signal: AbortSignal,
  ) {
    if (!url.pathname.startsWith("/api/")) return false;
    const session = this.auth.require(request);
    if (url.pathname === "/api/session" && request.method === "GET") {
      json(response, 200, {
        user: session.user,
        csrf: session.csrf,
        partition: session.partition,
        repositories: [...this.resources.allowed(session.partition)].map(
          (repository) => ({ repository }),
        ),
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
      try {
        this.resources.invalidate(session.partition);
        this.requestRefresh(session, command.repository);
      } catch {
        // A display-refresh failure cannot change a persisted GitHub outcome.
        console.warn(
          "Command recorded; display refresh is waiting for background synchronization.",
        );
      }
      json(response, 200, result);
      return true;
    }
    const { read, selection } = parseDisplayRead(input, this.db);
    if (
      input.operation === "refresh" &&
      !this.resources.allowed(session.partition).has(input.repository)
    )
      throw new HttpError(
        503,
        "Repository authorization is unavailable in the synchronized data. Wait for background sync.",
      );
    const result = this.resources.read(session, read, selection);
    if (!result.pending && input.operation === "refresh") {
      const snapshot = result.value as MaintenanceSnapshot;
      result.value = {
        ...snapshot,
        items: snapshot.items.filter(
          (row) => row.repository === input.repository,
        ),
        details: snapshot.details?.filter(
          (detail) => detail.item.repository === input.repository,
        ),
        issues: snapshot.issues?.filter(
          (row) => row.repository === input.repository,
        ),
        repositories: snapshot.repositories.filter(
          (row) => row.repository === input.repository,
        ),
      };
    }
    json(
      response,
      result.pending
        ? request.headers["x-maintenance-client"] === "2"
          ? 202
          : 503
        : 200,
      result.pending
        ? {
            pending: true,
            error:
              "Background synchronization is still collecting this data. Retry shortly.",
          }
        : result.value,
    );
    return true;
  }
  async endSession(session: AuthSession) {
    this.resources.clear(session.partition);
  }
  async close() {}
}
