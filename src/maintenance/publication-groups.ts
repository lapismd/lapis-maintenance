import type { WaveReport } from "./operator-types";
type Publication = WaveReport["publications"][number];
export interface PublicationGroup {
  repository?: string;
  publications: Publication[];
}
/** Use explicit report ownership only; legacy releases can identify an exact name. */
export function publicationGroups(
  report: WaveReport,
  matches: (repository: string, text?: string) => boolean,
): PublicationGroup[] {
  const owners = new Map<string, Set<string>>();
  for (const release of report.releases) {
    const repositories = owners.get(release.name) ?? new Set<string>();
    repositories.add(release.repository);
    owners.set(release.name, repositories);
  }
  const groups = new Map<string, PublicationGroup>();
  for (const publication of report.publications) {
    const legacyOwners = owners.get(publication.name);
    const repository =
      publication.repository ??
      (legacyOwners?.size === 1 ? [...legacyOwners][0] : undefined);
    if (
      !matches(repository ?? "", `${publication.name} ${publication.version}`)
    )
      continue;
    const key = repository ?? "";
    const group = groups.get(key) ?? { repository, publications: [] };
    group.publications.push(publication);
    groups.set(key, group);
  }
  return [...groups.values()]
    .toSorted((a, b) =>
      !a.repository
        ? 1
        : !b.repository
          ? -1
          : a.repository.localeCompare(b.repository),
    )
    .map((group) => ({
      ...group,
      publications: group.publications.toSorted(
        (a, b) =>
          a.name.localeCompare(b.name) ||
          b.version.localeCompare(a.version, undefined, { numeric: true }),
      ),
    }));
}
