<script lang="ts">
  import {
    Archive,
    CircleCheck,
    CircleDot,
    CircleX,
    Clock,
    Tag,
  } from "@lucide/svelte";
  import RepositoryTableHeader, {
    type TableSort,
  } from "./RepositoryTableHeader.svelte";
  import type { RepositoryRelease } from "../../maintenance/repository-home";
  let { releases }: { releases: RepositoryRelease[] } = $props();
  let filters = $state<Record<string, string[]>>({});
  let shown = $state(["name", "version", "status"]);
  let expanded = $state(false);
  let sort = $state<TableSort | null>(null);
  const columns = $derived([
    {
      id: "name",
      label: "Release",
      sortable: true,
      values: [...new Set(releases.map((release) => release.name))].sort(),
    },
    {
      id: "version",
      label: "Version",
      sortable: true,
      values: [
        ...new Set(
          releases.map((release) => release.version ?? release.baseline),
        ),
      ].sort(),
    },
    {
      id: "status",
      label: "Status",
      values: [...new Set(releases.map((release) => release.status))].sort(),
    },
  ]);
  const visible = $derived.by(() => {
    const filtered = releases.filter((release) =>
      (["name", "version", "status"] as const).every((id) => {
        const selected = filters[id] ?? [];
        const value =
          id === "name"
            ? release.name
            : id === "version"
              ? (release.version ?? release.baseline)
              : release.status;
        return !selected.length || selected.includes(value);
      }),
    );
    if (!sort) return filtered;
    const direction = sort.direction === "asc" ? 1 : -1;
    return filtered.toSorted((a, b) => {
      const result =
        sort?.id === "name"
          ? a.name.localeCompare(b.name)
          : compareVersions(versionOf(a), versionOf(b));
      return result * direction;
    });
  });
  function versionOf(release: RepositoryRelease) {
    return release.version ?? release.baseline;
  }
  function compareVersions(left: string, right: string) {
    const parts = (value: string) =>
      value.split(/[.-]/).map((part) => {
        const number = Number(part);
        return part !== "" && Number.isFinite(number) ? number : part;
      });
    const a = parts(left);
    const b = parts(right);
    for (let index = 0; index < Math.max(a.length, b.length); index++) {
      const x = a[index] ?? 0;
      const y = b[index] ?? 0;
      if (x === y) continue;
      if (typeof x === "number" && typeof y === "number") return x - y;
      return String(x).localeCompare(String(y), undefined, { numeric: true });
    }
    return 0;
  }
  const tones = {
    published: { icon: CircleCheck, tone: "success" },
    waiting: { icon: Clock, tone: "waiting" },
    superseded: { icon: Archive, tone: "muted" },
    failed: { icon: CircleX, tone: "failure" },
    held: { icon: CircleDot, tone: "waiting" },
  } as const;
  function tone(status: string) {
    return tones[status as keyof typeof tones] ?? { icon: Tag, tone: "muted" };
  }
</script>

<div class="repository-releases">
  <RepositoryTableHeader
    {columns}
    {filters}
    {shown}
    {expanded}
    {sort}
    onFilters={(value) => (filters = value)}
    onShown={(value) => (shown = value)}
    onExpanded={(value) => (expanded = value)}
    onSort={(value) => (sort = value)}
  />
  <table>
    <tbody>
      {#each visible as release (`${release.name}:${release.version ?? release.baseline}`)}
        {@const chip = tone(release.status)}
        {@const Icon = chip.icon}
        <tr>
          <th scope="row">
            {release.name}
            {#if expanded && release.baseline !== (release.version ?? release.baseline)}<small
                >Baseline {release.baseline}</small
              >{/if}
          </th>
          <td
            ><span class="repository-release-version">{versionOf(release)}</span
            ></td
          >
          <td>
            <span class="repository-release-chip" data-tone={chip.tone}>
              <Icon size={13} aria-hidden="true" />{release.status}
            </span>
          </td>
        </tr>
      {:else}
        <tr><td colspan="3">No releases match these filters.</td></tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .repository-releases {
    margin: 1rem 2rem 1.5rem;
    border: 1px solid var(--border);
    border-radius: 0.65rem;
    background: var(--card);
    overflow: hidden;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th,
  td {
    padding: 0.8rem 1rem;
    border-top: 1px solid var(--border);
    text-align: start;
    vertical-align: middle;
  }
  tbody th {
    font-weight: 600;
  }
  tbody th small {
    display: block;
    margin-top: 0.2rem;
    color: var(--muted-foreground);
    font-size: 0.75rem;
    font-weight: 500;
  }
  td:last-child {
    text-align: end;
  }
  .repository-release-version,
  .repository-release-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 600;
  }
  .repository-release-version {
    background: color-mix(in srgb, var(--foreground) 8%, var(--card));
    color: var(--muted-foreground);
  }
  .repository-release-chip {
    text-transform: capitalize;
  }
  .repository-release-chip[data-tone="success"] {
    background: color-mix(in srgb, var(--chart-2) 16%, var(--card));
    color: var(--chart-2);
  }
  .repository-release-chip[data-tone="waiting"] {
    --repository-release-waiting: color-mix(
      in srgb,
      var(--warning, var(--chart-4)) 45%,
      var(--foreground)
    );
    background: color-mix(
      in srgb,
      var(--repository-release-waiting) 14%,
      var(--card)
    );
    color: var(--repository-release-waiting);
  }
  .repository-release-chip[data-tone="failure"] {
    background: color-mix(in srgb, var(--destructive) 14%, var(--card));
    color: var(--destructive);
  }
  .repository-release-chip[data-tone="muted"] {
    background: color-mix(in srgb, var(--foreground) 8%, var(--card));
    color: var(--muted-foreground);
  }
  @media (max-width: 700px) {
    .repository-releases {
      margin-inline: 1rem;
    }
  }
</style>
