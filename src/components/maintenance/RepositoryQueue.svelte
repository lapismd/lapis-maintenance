<script lang="ts">
  import {
    CircleCheck,
    CircleDot,
    CircleX,
    ExternalLink,
    GitPullRequest,
    Minus,
  } from "@lucide/svelte";
  import { statusLabels, type MaintenanceItem } from "../../maintenance/types";
  import MaintenanceList from "../maintenance-list/MaintenanceList.svelte";
  import MaintenanceListRow from "../maintenance-list/MaintenanceListRow.svelte";
  let {
    items,
    kind,
    now,
    onOpen,
    repository = "unassigned",
  }: {
    items: MaintenanceItem[];
    kind: "pull-request" | "workflow";
    now?: string;
    onOpen?: (id: string) => void;
    repository?: string;
  } = $props();
  function age(value: string) {
    const minutes = Math.max(
      0,
      Math.round((Date.parse(now ?? "") - Date.parse(value)) / 60_000),
    );
    if (!Number.isFinite(minutes)) return "";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(value).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  }
  function detail(item: MaintenanceItem) {
    const identity =
      item.target.kind === "workflow"
        ? `#${item.target.runId}`
        : item.number
          ? `#${item.number}`
          : "";
    return [
      identity,
      statusLabels[item.status],
      item.reasons[0],
      age(item.updatedAt),
    ]
      .filter(Boolean)
      .join(" · ");
  }
</script>

<div class="maintenance-list-inset">
  <MaintenanceList
    {items}
    storageKey={`repository:${repository}:${kind}`}
    label={kind === "workflow" ? "Workflow runs" : "Pull requests"}
    noun={kind === "workflow" ? "workflow runs" : "pull requests"}
    columns={[
      {
        id: "status",
        label: "Status",
        value: (item) => statusLabels[item.status],
        sortable: true,
      },
      {
        id: "category",
        label: "Category",
        value: (item) => item.category,
        sortable: true,
      },
    ]}
    identify={(item) => item.id}
    emptyMessage={`No ${kind === "workflow" ? "workflow runs" : "pull requests"} match the current queue and filters.`}
  >
    {#snippet row(item, expanded)}
      <MaintenanceListRow
        {expanded}
        tone={item.status === "failed" || item.status === "blocked"
          ? "failure"
          : item.status === "passed" || item.status === "review-needed"
            ? "success"
            : "muted"}
      >
        {#snippet leading()}
          {#if item.kind === "pull-request"}<GitPullRequest size={16} />
          {:else if item.status === "failed"}<CircleX size={16} />
          {:else if item.status === "passed"}<CircleCheck size={16} />
          {:else if item.status === "running" || item.status === "approval-wait"}<CircleDot
              size={16}
            />
          {:else}<Minus size={16} />{/if}
        {/snippet}
        {#snippet title()}
          {#if onOpen}<button type="button" onclick={() => onOpen(item.id)}
              >{item.title}</button
            >
          {:else}<a href={item.url} target="_blank" rel="noopener noreferrer"
              >{item.title}</a
            >{/if}
        {/snippet}
        {#snippet metadata()}
          <span>{detail(item)}</span>
          <span
            >{item.category}{#if item.draft}
              · Draft{/if}</span
          >
        {/snippet}
        {#snippet trailing()}
          <span class="maintenance-queue-status"
            >{statusLabels[item.status]}</span
          >
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${item.title} on GitHub`}
            ><ExternalLink size={14} aria-hidden="true" /></a
          >
        {/snippet}
      </MaintenanceListRow>
    {/snippet}
  </MaintenanceList>
</div>

<style>
  .maintenance-queue-status {
    color: var(--muted-foreground);
    font-size: 0.75rem;
    white-space: nowrap;
  }
</style>
