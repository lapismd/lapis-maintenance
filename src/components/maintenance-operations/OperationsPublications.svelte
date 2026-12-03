<script lang="ts">
  import { PackageCheck } from "@lucide/svelte";
  import * as Table from "@lapismd/design-core/shadcn/table";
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
      >
        {#if !group.repository}<p class="operations-muted">
            The report does not identify a unique repository for these packages.
          </p>{/if}
        <Table.Root
          aria-label={`Verified versions for ${group.repository ?? "unassigned packages"}`}
        >
          <Table.Header
            ><Table.Row
              ><Table.Head>Package</Table.Head><Table.Head>Version</Table.Head
              ><Table.Head>Verification</Table.Head></Table.Row
            ></Table.Header
          >
          <Table.Body>
            {#each group.publications as publication (`${publication.name}:${publication.version}:${publication.integrity}`)}
              <Table.Row>
                <Table.Cell>{publication.name}</Table.Cell>
                <Table.Cell
                  ><a
                    class="operations-inline-link"
                    href={`https://www.npmjs.com/package/${encodeURIComponent(publication.name)}/v/${encodeURIComponent(publication.version)}`}
                    target="_blank"
                    rel="noopener noreferrer">{publication.version}</a
                  ></Table.Cell
                >
                <Table.Cell
                  ><RepositoryIdentifiers
                    placement="inline"
                    copyText={copyIdentifier}
                    commitId={publication.integrity}
                    commitLabel="package integrity"
                    commitChipLabel="Integrity"
                  /></Table.Cell
                >
              </Table.Row>
            {/each}
          </Table.Body>
        </Table.Root>
      </OperationsTimelineItem>
    {:else}<li class="operations-empty">
        No verified publications in this view.
      </li>{/each}
  </ol>
</OperationsSection>
