import type { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import type { AuthSession } from "./auth-store";
import { HttpError } from "./http";
import { repositoryNames } from "./store";
import { GithubTransport } from "../src/github/transport";
import { GithubWriteTransport } from "../src/github/write-transport";
import { GithubCommandPort } from "../src/github/command-port";
import { readCommandTarget } from "../src/github/command-preflight";
import { discoverRepositories } from "../src/github/repository-discovery";
import { DispatchReads } from "../src/github/dispatch-reads";
import { MemoryResponseCache } from "../src/cache/response-cache";
import type {
  MaintenanceCommand,
  MaintenanceItem,
  CommandResult,
} from "../src/maintenance/types";

const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export function commandSchema(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS maintenance_commands (
    actor INTEGER NOT NULL,id TEXT NOT NULL,payload TEXT NOT NULL,target TEXT NOT NULL,
    state TEXT NOT NULL,result TEXT,created INTEGER NOT NULL,PRIMARY KEY(actor,id));`);
  // A prior process may have written to GitHub before it stopped.
  db.exec(
    "UPDATE maintenance_commands SET state='uncertain' WHERE state='running'",
  );
}
export function validateCommand(
  value: unknown,
  db: DatabaseSync,
): MaintenanceCommand {
  if (!value || typeof value !== "object")
    throw new HttpError(400, "Invalid command.");
  const command = value as MaintenanceCommand;
  if (
    typeof command.requestId !== "string" ||
    !/^[a-zA-Z0-9:_-]{1,200}$/.test(command.requestId) ||
    !repositoryNames(db).includes(command.repository) ||
    typeof command.itemId !== "string" ||
    !command.target ||
    typeof command.target !== "object" ||
    !/^[a-f0-9]{40,64}$/.test(command.target.sha) ||
    !command.inputs ||
    typeof command.inputs !== "object" ||
    Array.isArray(command.inputs) ||
    ![
      "mark-ready",
      "approve-pr",
      "request-changes",
      "comment",
      "merge-pr",
      "enable-auto-merge",
      "disable-auto-merge",
      "rerun-failed",
      "cancel-run",
      "approve-run",
      "approve-deployment",
      "reject-deployment",
      "dispatch-workflow",
    ].includes(command.kind)
  )
    throw new HttpError(400, "The command identity or repository is invalid.");
  const root = command.repository;
  if (command.target.kind === "pull-request") {
    if (
      !new RegExp(
        "^pr:" + root.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ":[1-9]\\d*$",
      ).test(command.itemId)
    )
      throw new HttpError(400, "Invalid pull request identity.");
  } else if (
    command.target.kind === "workflow" ||
    command.target.kind === "deployment"
  ) {
    if (
      !Number.isSafeInteger(command.target.runId) ||
      command.target.runId < 1 ||
      (command.target.kind === "workflow" &&
        (!Number.isSafeInteger(command.target.attempt) ||
          command.target.attempt < 1)) ||
      (command.target.kind === "deployment" &&
        (!Number.isSafeInteger(command.target.environmentId) ||
          command.target.environmentId < 1))
    )
      throw new HttpError(400, "Invalid workflow identity.");
  } else if (command.target.kind !== "dispatch")
    throw new HttpError(400, "Unsupported command target.");
  if (
    command.inputs.body !== undefined &&
    (typeof command.inputs.body !== "string" ||
      command.inputs.body.length > 65_536)
  )
    throw new HttpError(400, "Invalid review text.");
  return command;
}
export async function executeCommand(
  db: DatabaseSync,
  session: AuthSession,
  command: MaintenanceCommand,
  signal: AbortSignal,
  send: typeof fetch = fetch,
): Promise<CommandResult> {
  const payload = digest(command),
    target = digest([command.itemId, command.kind, command.target]);
  const actor = session.user.id;
  const existing = db
    .prepare("SELECT * FROM maintenance_commands WHERE actor=? AND id=?")
    .get(actor, command.requestId);
  if (existing) {
    if (existing.payload !== payload)
      throw new HttpError(409, "This request ID belongs to another operation.");
    return existing.result
      ? JSON.parse(String(existing.result))
      : {
          status: "uncertain",
          message:
            "This request was already reserved. Inspect GitHub before continuing; it will not be replayed.",
        };
  }
  const held = db
    .prepare(
      "SELECT 1 FROM maintenance_commands WHERE actor=? AND (state='running' OR (target=? AND state='uncertain')) LIMIT 1",
    )
    .get(actor, target);
  if (held)
    return {
      status: "rejected",
      message:
        "A previous operation is pending or uncertain. Inspect GitHub before continuing.",
    };
  signal.throwIfAborted();
  db.prepare(
    "INSERT INTO maintenance_commands VALUES (?,?,?,?,'running',NULL,?)",
  ).run(actor, command.requestId, payload, target, Date.now());
  const cache = new MemoryResponseCache(),
    client = new GithubTransport(session.token, cache, send);
  const writer = new GithubWriteTransport(session.token, send);
  let result: CommandResult;
  try {
    // Policy holds stay authoritative, independently of monitoring membership.
    const policy = await discoverRepositories(
      client,
      { additions: [], exclusions: [] },
      signal,
      { fresh: true },
    );
    if (policy.coverage.some((row) => !row.available))
      throw new Error(
        "The current repository policy could not be verified. Refresh before acting.",
      );
    const hold = policy.defaults.find(
      (row) => row.repository === command.repository,
    )?.holdReason;
    const item: MaintenanceItem = {
      id: command.itemId,
      repository: command.repository,
      title: "",
      kind:
        command.target.kind === "pull-request"
          ? "pull-request"
          : command.target.kind === "deployment"
            ? "approval"
            : "workflow",
      number:
        command.target.kind === "pull-request"
          ? Number(command.itemId.split(":").at(-1))
          : undefined,
      target: command.target,
      actions: [],
      status: "unavailable",
      category: "product",
      updatedAt: "",
      url: "",
      reasons: [],
    };
    const port = new GithubCommandPort(client, writer, {
      readSnapshot: async () => {
        throw new Error("Inventory is not a command preflight.");
      },
      refreshRepository: async () => {
        throw new Error("Inventory is not a command preflight.");
      },
      readDetails: async () => {
        throw new Error("Cached details cannot authorize a command.");
      },
      readCommandTarget: (request, owned) =>
        readCommandTarget(
          client,
          item,
          session.user.login,
          hold,
          request,
          owned,
        ),
    });
    port.dispatch = new DispatchReads(client);
    result = await port.execute(command, signal);
  } catch {
    result = {
      status: "rejected",
      message:
        "The current target, permissions or repository policy could not be verified. Refresh before acting.",
    };
  } finally {
    client.dispose();
    writer.dispose();
    await Promise.allSettled([client.drain(), writer.drain()]);
    await cache.close();
  }
  db.prepare(
    "UPDATE maintenance_commands SET state=?,result=? WHERE actor=? AND id=?",
  ).run(
    result.status === "uncertain" ? "uncertain" : "finished",
    JSON.stringify(result),
    actor,
    command.requestId,
  );
  return result;
}
