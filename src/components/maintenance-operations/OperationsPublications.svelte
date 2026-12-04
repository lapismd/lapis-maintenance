<script lang="ts">
  import { PackageCheck } from "@lucide/svelte";
  import { RelativeTime } from "@lapismd/design-core/shadcn/relative-time";
  import MaintenanceList from "../maintenance-list/MaintenanceList.svelte";
  import MaintenanceListRow from "../maintenance-list/MaintenanceListRow.svelte";
  import { RepositoryIdentifiers } from "@lapismd/repository-ui/jj";
  import { copyIdentifier } from "../../maintenance/copy-identifier";
  import { publicationGroups } from "../../maintenance/publication-groups";
  import type { WaveReport } from "../../maintenance/operator-types";
  import OperationsSection from "./OperationsSection.svelte";
  import OperationsTimelineItem from "./OperationsTimelineItem.svelte";
  let {
    report,
    matches,
  }: {
    report: WaveReport;
    matches: (repository: string, text?: string) => boolean;
  } = $props();
  const groups = $derived(publicationGroups(report, matches));
</script>

<OperationsSection
  title="Verified publications"
  count={groups.length}
  icon={PackageCheck}
>
  <ol class="operations-timeline">
    {#each groups as group (group.repository ?? "unknown")}
      <OperationsTimelineItem
        title={group.repository ?? "Repository unavailable"}
        summary={`${group.publications.length} verified package versions`}
        status="published"
        icon={PackageCheck}
        detailsInset={false}
      >
        {#if !group.repository}<p class="operations-muted">
            The report does not identify a unique repository for these packages.
          </p>{/if}
        <MaintenanceList
          items={group.publications}
          label={`Verified versions for ${group.repository ?? "unassigned packages"}`}
          noun="versions"
          storageKey={`publications:${group.repository ?? "unassigned"}`}
          columns={[
            {
              id: "name",
              label: "Package",
              value: (publication) => publication.name,
              sortable: true,
            },
            {
              id: "version",
              label: "Version",
              value: (publication) => publication.version,
              sortable: true,
            },
          ]}
          identify={(publication) =>
            `${publication.name}:${publication.version}:${publication.integrity}`}
          emptyMessage="No verified versions match these filters."
        >
          {#snippet row(publication, expanded)}
            <MaintenanceListRow {expanded} tone="success">
              {#snippet leading()}<PackageCheck size={16} />{/snippet}
              {#snippet title()}
                <span>{publication.name}</span>
                <a
                  href={`https://www.npmjs.com/package/${encodeURIComponent(publication.name)}/v/${encodeURIComponent(publication.version)}`}
                  target="_blank"
                  rel="noopener noreferrer">{publication.version}</a
                >
              {/snippet}
              {#snippet metadata()}
                {#if publication.publishedAt}<span
                    >Published <RelativeTime
                      timestamp={publication.publishedAt}
                    /></span
                  >{:else}<span>Publication date unavailable</span>{/if}
                {#if publication.registryObservedAt}<span
                    >Registry checked <RelativeTime
                      timestamp={publication.registryObservedAt}
                    /></span
                  >{/if}
              {/snippet}
              {#snippet trailing()}
                <RepositoryIdentifiers
                  placement="inline"
                  copyText={copyIdentifier}
                  commitId={publication.integrity}
                  commitLabel="package integrity"
                  commitChipLabel="Integrity"
                />
              {/snippet}
            </MaintenanceListRow>
          {/snippet}
        </MaintenanceList>
      </OperationsTimelineItem>
    {:else}<li class="operations-empty">
        No verified publications in this view.
      </li>{/each}
  </ol>
</OperationsSection>
