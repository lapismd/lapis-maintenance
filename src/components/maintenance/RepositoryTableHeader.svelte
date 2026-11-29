<script lang="ts">
  import * as Popover from "@lapismd/design-core/shadcn/popover";
  import {
    ArrowDown,
    ArrowUp,
    Check,
    Columns3,
    ListFilter,
    Rows2,
    Rows3,
  } from "@lucide/svelte";
  export type TableColumn = {
    id: string;
    label: string;
    values: string[];
    sortable?: boolean;
  };
  export type TableSort = { id: string; direction: "asc" | "desc" };
  let {
    columns,
    filters,
    shown,
    expanded,
    sort,
    onFilters,
    onShown,
    onExpanded,
    onSort,
  }: {
    columns: TableColumn[];
    filters: Record<string, string[]>;
    shown: string[];
    expanded: boolean;
    sort: TableSort | null;
    onFilters: (filters: Record<string, string[]>) => void;
    onShown: (shown: string[]) => void;
    onExpanded: (expanded: boolean) => void;
    onSort: (sort: TableSort) => void;
  } = $props();
  const active = $derived(
    columns.filter((column) => shown.includes(column.id)),
  );
  function selected(id: string) {
    return filters[id] ?? [];
  }
  function toggleValue(id: string, value: string) {
    const current = selected(id);
    onFilters({
      ...filters,
      [id]: current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    });
  }
  function toggleShown(id: string) {
    if (shown.includes(id)) {
      onShown(shown.filter((item) => item !== id));
      onFilters({ ...filters, [id]: [] });
      return;
    }
    onShown([...shown, id]);
  }
</script>

<div class="repository-table-header">
  {#each active as column (column.id)}
    <Popover.Root>
      <Popover.Trigger>
        {#snippet child({ props })}
          <button
            {...props}
            type="button"
            class="repository-table-header-button"
            data-active={selected(column.id).length ? "true" : undefined}
            aria-label={selected(column.id).length
              ? `Filter ${column.label}: ${selected(column.id).join(", ")}`
              : `Filter ${column.label}`}
            >{column.label}<ListFilter size={14} aria-hidden="true" /></button
          >
        {/snippet}
      </Popover.Trigger>
      <Popover.Content
        align="start"
        style="width:16rem;padding:0.35rem"
        aria-label={`${column.label} filter`}
      >
        <div
          class="repository-table-menu"
          role="listbox"
          aria-multiselectable="true"
        >
          {#if column.sortable}
            <button
              type="button"
              onclick={() => onSort({ id: column.id, direction: "asc" })}
              >Sort ascending{#if sort?.id === column.id && sort.direction === "asc"}<ArrowUp
                  size={14}
                  aria-hidden="true"
                />{/if}</button
            >
            <button
              type="button"
              onclick={() => onSort({ id: column.id, direction: "desc" })}
              >Sort descending{#if sort?.id === column.id && sort.direction === "desc"}<ArrowDown
                  size={14}
                  aria-hidden="true"
                />{/if}</button
            >
          {/if}
          <button
            type="button"
            role="option"
            aria-selected={!selected(column.id).length}
            onclick={() => onFilters({ ...filters, [column.id]: [] })}
            >All {column.label.toLowerCase()}</button
          >
          {#each column.values as value (value)}
            <button
              type="button"
              role="option"
              aria-selected={selected(column.id).includes(value)}
              onclick={() => toggleValue(column.id, value)}
              >{value}{#if selected(column.id).includes(value)}<Check
                  size={14}
                  aria-hidden="true"
                />{/if}</button
            >
          {/each}
        </div>
      </Popover.Content>
    </Popover.Root>
  {/each}
  <span class="repository-table-header-spacer"></span>
  <button
    type="button"
    class="repository-table-header-button"
    aria-pressed={expanded}
    aria-label={expanded ? "Show compact rows" : "Show expanded rows"}
    onclick={() => onExpanded(!expanded)}
    >{#if expanded}<Rows2 size={15} aria-hidden="true" />{:else}<Rows3
        size={15}
        aria-hidden="true"
      />{/if}</button
  >
  <Popover.Root>
    <Popover.Trigger>
      {#snippet child({ props })}
        <button
          {...props}
          type="button"
          class="repository-table-header-button"
          aria-label="Choose filter columns"
          ><Columns3 size={15} aria-hidden="true" /></button
        >
      {/snippet}
    </Popover.Trigger>
    <Popover.Content
      align="end"
      style="width:16rem;padding:0.35rem"
      aria-label="Filter columns"
    >
      <div
        class="repository-table-menu"
        role="listbox"
        aria-multiselectable="true"
      >
        {#each columns as column (column.id)}
          <button
            type="button"
            role="option"
            aria-selected={shown.includes(column.id)}
            onclick={() => toggleShown(column.id)}
            >{column.label}{#if shown.includes(column.id)}<Check
                size={14}
                aria-hidden="true"
              />{/if}</button
          >
        {/each}
      </div>
    </Popover.Content>
  </Popover.Root>
</div>

<style>
  .repository-table-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.15rem;
    padding: 0.35rem 0.45rem;
    border-bottom: 1px solid var(--border);
    background: color-mix(in srgb, var(--foreground) 3%, var(--card));
  }
  .repository-table-header-spacer {
    flex: 1;
  }
  .repository-table-header :global(.repository-table-header-button) {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0.6rem;
    border: 0;
    border-radius: 0.45rem;
    background: transparent;
    color: var(--muted-foreground);
    font: inherit;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
  }
  .repository-table-header :global(.repository-table-header-button:hover),
  .repository-table-header
    :global(.repository-table-header-button:focus-visible) {
    background: color-mix(in srgb, var(--foreground) 12%, var(--card));
    color: var(--foreground);
  }
  .repository-table-header
    :global(.repository-table-header-button[data-active="true"]),
  .repository-table-header
    :global(.repository-table-header-button[aria-pressed="true"]) {
    background: color-mix(in srgb, var(--primary) 14%, var(--card));
    color: var(--foreground);
  }
  :global(.repository-table-menu) {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }
  :global(.repository-table-menu > button) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.4rem 0.55rem;
    border: 0;
    border-radius: 0.4rem;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: start;
    text-transform: capitalize;
    cursor: pointer;
  }
  :global(.repository-table-menu > button:hover),
  :global(.repository-table-menu > button:focus-visible),
  :global(.repository-table-menu > button[aria-selected="true"]) {
    background: color-mix(in srgb, var(--foreground) 10%, var(--card));
  }
</style>
