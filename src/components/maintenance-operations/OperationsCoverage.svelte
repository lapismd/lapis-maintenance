<script lang="ts">
  import { CircleAlert, ExternalLink } from "@lucide/svelte";
  import type { WaveReport } from "../../maintenance/operator-types";
  import OperationsTimelineItem from "./OperationsTimelineItem.svelte";
  import OperationsSource from "./OperationsSource.svelte";
  let { report }: { report: WaveReport } = $props();
  const global = $derived(
    report.coverage.some((gap) => gap.scope !== "dependency-chain"),
  );
  const affected = $derived(
    global
      ? report.nodes.map((node) => node.repository)
      : [
          ...new Set(
            report.coverage.flatMap((gap) => gap.affectedRepositories ?? []),
          ),
        ],
  );
</script>

<OperationsTimelineItem
  title="Coordinator collection"
  summary={`Dependency planning paused for ${affected.length} repositories`}
  status="collection-wait"
  icon={CircleAlert}
>
  <p>
    {#if global}A configured source could not be verified. Package ownership is
      incomplete, so dependency planning is paused across the public inventory.{:else}Source
      metadata collection failed after package ownership was verified. Planning
      is paused only for the affected dependency chains; independent
      repositories retain their usual checks.{/if}
  </p>
  <p>
    <strong>Recovery:</strong> Recollection pending. The next coordinator reconciliation
    retries collection. Refreshing Maintenance reloads the latest report.
  </p>
  <p>
    <strong>Next step if retries keep failing:</strong> Check source visibility, GitHub
    read access and public inventory configuration in dependency-automation. This
    does not request a source-code change in each affected repository.
  </p>
  <a
    class="operations-inline-link"
    href="https://github.com/lapismd/dependency-automation/actions/workflows/reconcile.yml"
    target="_blank"
    rel="noopener noreferrer"
    ><ExternalLink aria-hidden="true" size={14} />Open coordinator workflow</a
  >
  <ul>
    {#each report.coverage as gap}
      <li>
        {#if gap.repository}<OperationsSource
            repository={gap.repository}
            sha={gap.sourceSha}
          />{:else}Source identity unavailable; private coordinates are not
          included.{/if}
        <p>{gap.reason}</p>
        <details>
          <summary>Collection reference</summary><code>{gap.opaqueId}</code>
        </details>
      </li>
    {/each}
  </ul>
  <details>
    <summary>Affected repositories ({affected.length})</summary>
    <ul>
      {#each affected as repository}<li>
          <OperationsSource {repository} />
        </li>{/each}
    </ul>
  </details>
</OperationsTimelineItem>
