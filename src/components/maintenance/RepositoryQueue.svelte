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
  import RepositoryTableHeader, {
    type TableSort,
  } from "./RepositoryTableHeader.svelte";
  let {
    items,
    kind,
    now,
    onOpen,
  }: {
    items: MaintenanceItem[];
    kind: "pull-request" | "workflow";
    now?: string;
    onOpen?: (id: string) => void;
  } = $props();
  let filters = $state<Record<string, string[]>>({});
  let shown = $state(["status", "category"]);
  let expanded = $state(false);
  let sort = $state<TableSort | null>(null);
  const columns = $derived([
    {
      id: "status",
      label: "Status",
      sortable: true,
      values: [
        ...new Set(items.map((item) => statusLabels[item.status])),
      ].sort(),
    },
    {
      id: "category",
      label: "Category",
      sortable: true,
      values: [...new Set(items.map((item) => item.category))].sort(),
    },
  ]);
  const visible = $derived.by(() => {
    const filtered = items.filter((item) => {
      const status = filters.status ?? [];
      const category = filters.category ?? [];
      return (
        (!status.length || status.includes(statusLabels[item.status])) &&
        (!category.length || category.includes(item.category))
      );
    });
    if (!sort) return filtered;
    const direction = sort.direction === "asc" ? 1 : -1;
    return filtered.toSorted((a, b) => {
      const result =
        sort?.id === "category"
          ? a.category.localeCompare(b.category)
          : statusLabels[a.status].localeCompare(statusLabels[b.status]);
      return result * direction;
    });
  });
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

<div class="repository-queue">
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
  {#if visible.length}
    <ul>
      {#each visible as item (item.id)}
        <li>
          <span
            class="repository-queue-mark"
            data-status={item.status}
            aria-hidden="true"
          >
            {#if item.kind === "pull-request"}<GitPullRequest size={16} />
            {:else if item.status === "failed"}<CircleX size={16} />
            {:else if item.status === "passed"}<CircleCheck size={16} />
            {:else if item.status === "running" || item.status === "approval-wait"}<CircleDot
                size={16}
              />
            {:else}<Minus size={16} />{/if}
          </span>
          <div class="repository-queue-copy">
            {#if onOpen}<button type="button" onclick={() => onOpen(item.id)}
                >{item.title}</button
              >{:else}<a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer">{item.title}</a
              >{/if}
            <p>{detail(item)}</p>
            {#if expanded}<p class="repository-queue-extra">
                {item.category} · {new Date(item.updatedAt).toLocaleString(
                  "en-GB",
                  { timeZone: "UTC" },
                )} UTC{#if item.draft}
                  · Draft{/if}{#if item.reasons.length}
                  · {item.reasons.join(" ")}{/if}
              </p>{/if}
          </div>
          <a
            class="repository-queue-github"
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${item.title} on GitHub`}
            ><ExternalLink size={14} aria-hidden="true" /></a
          >
        </li>
      {/each}
    </ul>
  {:else}<p class="repository-queue-empty">
      No {kind === "workflow" ? "workflow runs" : "pull requests"} are in the current
      queue.
    </p>{/if}
</div>

<style>
  .repository-queue {
    margin: 1rem 2rem 1.5rem;
    border: 1px solid var(--border);
    border-radius: 0.65rem;
    background: var(--card);
    overflow: hidden;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 1.5rem minmax(0, 1fr) auto;
    gap: 0.75rem;
    align-items: start;
    padding: 0.85rem 1rem;
    border-top: 1px solid var(--border);
  }
  li:first-child {
    border-top: 0;
  }
  li:hover {
    background: color-mix(in srgb, var(--foreground) 4%, transparent);
  }
  .repository-queue-mark {
    display: flex;
    margin-top: 0.1rem;
    color: var(--muted-foreground);
  }
  .repository-queue-mark[data-status="passed"],
  .repository-queue-mark[data-status="review-needed"] {
    color: var(--chart-2);
  }
  .repository-queue-mark[data-status="failed"],
  .repository-queue-mark[data-status="blocked"] {
    color: var(--destructive);
  }
  .repository-queue-mark[data-status="running"],
  .repository-queue-mark[data-status="approval-wait"] {
    color: var(--chart-4);
  }
  .repository-queue-copy {
    min-width: 0;
  }
  .repository-queue-copy button,
  .repository-queue-copy a {
    padding: 0;
    border: 0;
    background: none;
    color: var(--foreground);
    font: inherit;
    font-weight: 600;
    text-align: start;
    cursor: pointer;
  }
  .repository-queue-copy p,
  .repository-queue-extra {
    margin: 0.2rem 0 0;
    color: var(--muted-foreground);
    font-size: 0.75rem;
  }
  .repository-queue-github {
    color: var(--muted-foreground);
  }
  .repository-queue-empty {
    margin: 0;
    padding: 1rem;
    color: var(--muted-foreground);
    font-size: 0.8rem;
  }
  @media (max-width: 700px) {
    .repository-queue {
      margin-inline: 1rem;
    }
  }
</style>
