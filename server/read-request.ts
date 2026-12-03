import type { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import type { ActivityQuery } from "../src/maintenance/activity/types";
import type { RepositorySelection } from "../src/github/models";
import type {
  DispatchRef,
  DispatchWorkflow,
} from "../src/maintenance/dispatch/types";
import type { ReviewResource } from "../src/maintenance/review/types";
import { validRepository } from "../src/github/models";
import { repositoryNames } from "./store";
import { HttpError } from "./http";

export const allRepositories: RepositorySelection = {
  additions: [],
  exclusions: [],
};
export type DisplayRead =
  | { operation: "snapshot" }
  | { operation: "details"; id: string }
  | { operation: "report" }
  | {
      operation: "review";
      id: string;
      resource: ReviewResource;
      cursor?: string;
    }
  | {
      operation: "activity";
      query: ActivityQuery;
      cursor?: string;
    }
  | { operation: "dispatch-discover"; repository: string }
  | {
      operation: "dispatch-target";
      repository: string;
      workflow: DispatchWorkflow;
      ref: DispatchRef;
    };

export function itemRepository(id: string) {
  const match =
    /^(?:pr|run|workflow|deployment|approval):(lapismd\/[^:]+):[1-9]\d*(?::[1-9]\d*)?$/.exec(
      id,
    );
  if (!match || !validRepository(match[1]!))
    throw new HttpError(400, "Invalid Maintenance item identity.");
  return match[1]!;
}
export function readKey(read: DisplayRead) {
  return createHash("sha256").update(JSON.stringify(read)).digest("hex");
}
export function parseDisplayRead(input: Record<string, any>, db: DatabaseSync) {
  const names = repositoryNames(db);
  const repository = (value: unknown) => {
    if (typeof value !== "string" || !names.includes(value))
      throw new HttpError(403, "Only monitored repositories can be selected.");
    return value;
  };
  const raw = input.selection;
  if (
    !raw ||
    ![raw.additions, raw.exclusions].every(
      (list) =>
        Array.isArray(list) &&
        list.length <= 500 &&
        list.every(
          (v: unknown) =>
            typeof v === "string" &&
            validRepository(v) &&
            v.startsWith("lapismd/"),
        ),
    )
  )
    throw new HttpError(400, "Invalid repository selection.");
  for (const value of raw.additions) repository(value);
  const selection: RepositorySelection = {
    additions: [...new Set<string>(raw.additions)].sort(),
    exclusions: [...new Set<string>(raw.exclusions)].sort(),
  };
  let read: DisplayRead;
  const id = () => {
    if (typeof input.id !== "string") throw new HttpError(400, "Invalid item.");
    repository(itemRepository(input.id));
    return input.id as string;
  };
  const cursor = input.cursor;
  if (
    cursor !== undefined &&
    (typeof cursor !== "string" || cursor.length > 32_000)
  )
    throw new HttpError(400, "Invalid cursor.");
  switch (input.operation) {
    case "snapshot":
      read = { operation: "snapshot" };
      break;
    case "refresh":
      repository(input.repository);
      read = { operation: "snapshot" };
      break;
    case "details":
      read = { operation: "details", id: id() };
      break;
    case "report":
      read = { operation: "report" };
      break;
    case "review":
      if (
        !["overview", "checks", "approvals", "activity"].includes(
          input.resource,
        )
      )
        throw new HttpError(400, "Unknown review resource.");
      read = {
        operation: "review",
        id: id(),
        resource: input.resource,
        ...(cursor ? { cursor } : {}),
      };
      break;
    case "activity": {
      const q = input.query;
      if (
        !q ||
        typeof q.search !== "string" ||
        q.search.length > 4000 ||
        ![q.repositories, q.statuses, q.kinds].every(
          (list) =>
            Array.isArray(list) &&
            list.length <= 500 &&
            list.every((v: unknown) => typeof v === "string"),
        )
      )
        throw new HttpError(400, "Invalid activity request.");
      for (const value of q.repositories) repository(value);
      read = {
        operation: "activity",
        query: {
          search: q.search,
          repositories: selection.exclusions.length
            ? names
                .filter(
                  (r) =>
                    !selection.exclusions.includes(r) &&
                    (!q.repositories.length || q.repositories.includes(r)),
                )
                .sort()
            : [...new Set<string>(q.repositories)].sort(),
          repositoriesRestricted:
            q.repositoriesRestricted === true ||
            selection.exclusions.length > 0,
          statuses: [...q.statuses].sort(),
          kinds: [...q.kinds].sort(),
        },
        ...(cursor ? { cursor } : {}),
      };
      break;
    }
    case "dispatch-discover":
      read = {
        operation: "dispatch-discover",
        repository: repository(input.repository),
      };
      break;
    case "dispatch-target": {
      const workflow = input.workflow,
        ref = input.ref;
      if (
        !workflow ||
        !Number.isSafeInteger(workflow.id) ||
        workflow.id < 1 ||
        typeof workflow.path !== "string" ||
        !/^\.github\/workflows\/[^/]+\.ya?ml$/.test(workflow.path) ||
        !ref ||
        typeof ref.ref !== "string" ||
        !/^refs\/(heads|tags)\/[^\x00-\x20]+$/.test(ref.ref) ||
        typeof ref.sha !== "string" ||
        !/^[a-f0-9]{40,64}$/.test(ref.sha)
      )
        throw new HttpError(400, "Choose a workflow and ref.");
      read = {
        operation: "dispatch-target",
        repository: repository(input.repository),
        workflow: {
          id: workflow.id,
          path: workflow.path,
          name:
            typeof workflow.name === "string"
              ? workflow.name.slice(0, 500)
              : workflow.path,
          url: `https://github.com/${input.repository}/actions/workflows/${workflow.id}`,
          inputs: [],
        },
        ref: {
          ref: ref.ref,
          sha: ref.sha,
          name: ref.ref.replace(/^refs\/(heads|tags)\//, ""),
          kind: ref.ref.startsWith("refs/tags/") ? "tag" : "branch",
        },
      };
      break;
    }
    default:
      throw new HttpError(400, "Unknown Maintenance operation.");
  }
  return { read, selection };
}
export function readRepositories(read: DisplayRead): string[] {
  if ("id" in read) return [itemRepository(read.id)];
  if ("repository" in read) return [read.repository];
  if (read.operation === "report") return ["lapismd/dependency-automation"];
  if (read.operation === "activity") return read.query.repositories;
  return [];
}
