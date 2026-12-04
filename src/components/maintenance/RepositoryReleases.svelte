<script lang="ts">
  import {
    Archive,
    CircleCheck,
    CircleDot,
    CircleX,
    Clock,
    Tag,
  } from "@lucide/svelte";
  import { Badge } from "@lapismd/design-core/shadcn/badge";
  import MaintenanceList from "../maintenance-list/MaintenanceList.svelte";
  import MaintenanceListRow from "../maintenance-list/MaintenanceListRow.svelte";
  import type { RepositoryRelease } from "../../maintenance/repository-home";
  let {
    releases,
    repository = "unassigned",
  }: { releases: RepositoryRelease[]; repository?: string } = $props();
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

<div class="maintenance-list-inset">
  <MaintenanceList
    items={releases}
    storageKey={`repository:${repository}:releases`}
    label="Releases"
    noun="releases"
    columns={[
      {
        id: "name",
        label: "Release",
        value: (release) => release.name,
        sortable: true,
      },
      {
        id: "version",
        label: "Version",
        value: (release) => release.version ?? release.baseline,
        sortable: true,
      },
      {
        id: "status",
        label: "Status",
        value: (release) => release.status,
        sortable: true,
      },
    ]}
    identify={(release) =>
      `${release.name}:${release.version ?? release.baseline}`}
    emptyMessage="No releases match these filters."
  >
    {#snippet row(release, expanded)}
      {@const chip = tone(release.status)}
      {@const Icon = chip.icon}
      <MaintenanceListRow {expanded} tone={chip.tone}>
        {#snippet leading()}<Icon size={16} />{/snippet}
        {#snippet title()}<span>{release.name}</span><Badge variant="outline"
            >{release.version ?? release.baseline}</Badge
          >{/snippet}
        {#snippet metadata()}<span>Baseline {release.baseline}</span><span
            >Coordinator release observation</span
          >{/snippet}
        {#snippet trailing()}<Badge variant="secondary">{release.status}</Badge
          >{/snippet}
      </MaintenanceListRow>
    {/snippet}
  </MaintenanceList>
</div>
