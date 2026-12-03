import type { GithubTransport } from "../src/github/transport";
import type {
  RepositoryDefault,
  RepositorySelection,
} from "../src/github/models";
import { validRepository } from "../src/github/models";
import { discoverRepositories } from "../src/github/repository-discovery";
import { repositoryNames, saveRepositories } from "./store";
import { activeRepository } from "../src/maintenance/retired-repositories";
import type { DatabaseSync } from "node:sqlite";

export async function discoverScope(
  db: DatabaseSync,
  client: GithubTransport,
  signal: AbortSignal,
) {
  const rows = await client.pages<{ full_name: string }>(
    "/orgs/lapismd/repos?type=all&per_page=100",
    signal,
    { force: true },
  );
  const names = rows.map((row) => row.full_name.toLowerCase());
  if (
    names.some(
      (name) => !validRepository(name) || !name.startsWith("lapismd/"),
    ) ||
    new Set(names).size !== names.length
  )
    throw new Error("Repository discovery returned incomplete identities.");
  const active = names.filter(activeRepository);
  saveRepositories(db, active);
  return active;
}
export function hostedDiscovery(db: DatabaseSync) {
  return async (
    client: GithubTransport,
    selection: RepositorySelection,
    signal: AbortSignal,
    options: Parameters<typeof discoverRepositories>[3],
  ) => {
    const policy = await discoverRepositories(
      client,
      { additions: [], exclusions: [] },
      signal,
      options,
    );
    const defaults: RepositoryDefault[] = repositoryNames(db).map(
      (repository) =>
        policy.defaults.find((row) => row.repository === repository) ?? {
          repository,
        },
    );
    const repositories = new Map(
      defaults
        .filter((row) => !selection.exclusions.includes(row.repository))
        .map((row) => [row.repository, row]),
    );
    return { repositories, defaults, coverage: policy.coverage };
  };
}
