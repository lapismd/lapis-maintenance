<script lang="ts">
  import * as Alert from "@lapismd/design-core/shadcn/alert";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { CircleAlert, ArrowUpRight, GitBranch } from "@lucide/svelte";
  import type { MaintenanceItem } from "../../maintenance/types";
  let {
    failures,
    onOpen,
  }: {
    failures: MaintenanceItem[];
    onOpen?: (id: string) => void;
  } = $props();
</script>

{#if failures.length}
  <div class="post-merge-banner">
    <Alert.Root variant="destructive" aria-label="Post-merge failures">
      <CircleAlert aria-hidden="true" />
      <Alert.Title>
        {failures.length === 1
          ? "Post-merge check failed"
          : `${failures.length} post-merge checks failed`}
      </Alert.Title>
      <Alert.Description>
        <p>
          Default-branch workflows need attention. Open a failure to inspect its
          jobs and rerun eligible checks.
        </p>
        <ul class="post-merge-runs">
          {#each failures as item (item.id)}
            <li>
              <div class="post-merge-run-context">
                <strong>{item.postMerge?.workflow ?? item.title}</strong>
                <span
                  ><GitBranch size={12} aria-hidden="true" />{item.postMerge
                    ?.branch}
                  <code>{item.target.sha.slice(0, 8)}</code>
                  {#if item.target.kind === "workflow"}· #{item.target.runId} · attempt
                    {item.target.attempt}{/if}
                </span>
                <time datetime={item.updatedAt}
                  >{new Date(item.updatedAt).toLocaleString("en-GB", {
                    timeZone: "UTC",
                  })} UTC</time
                >
              </div>
              {#if onOpen}
                <Button
                  variant="outline"
                  size="sm"
                  onclick={() => onOpen?.(item.id)}
                  aria-label={`View failure: ${item.postMerge?.workflow ?? item.title}`}
                >
                  View failure<ArrowUpRight
                    data-icon="inline-end"
                    aria-hidden="true"
                  />
                </Button>
              {:else}
                <Button
                  variant="outline"
                  size="sm"
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  >View failure<ArrowUpRight
                    data-icon="inline-end"
                    aria-hidden="true"
                  /></Button
                >
              {/if}
            </li>
          {/each}
        </ul>
      </Alert.Description>
    </Alert.Root>
  </div>
{/if}

<style>
  .post-merge-banner {
    margin: 1.25rem 2rem 0;
    min-width: 0;
    --ui-alert-background: color-mix(
      in oklch,
      var(--destructive) 5%,
      var(--card)
    );
  }
  .post-merge-runs {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin: 0.75rem 0 0;
    padding: 0;
    list-style: none;
  }
  .post-merge-runs li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem;
    border-top: 1px solid var(--border);
    padding-top: 0.75rem;
  }
  .post-merge-run-context {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .post-merge-run-context span {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .post-merge-run-context time {
    font-size: 0.75rem;
  }
  @media (max-width: 700px) {
    .post-merge-banner {
      margin-inline: 1rem;
    }
  }
</style>
