<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as DropdownMenu from "@lapismd/design-core/shadcn/dropdown-menu";
  import * as ToggleGroup from "@lapismd/design-core/shadcn/toggle-group";
  import { Columns3, Rows2, AlignJustify } from "@lucide/svelte";
  import MaintenanceListFilter from "./MaintenanceListFilter.svelte";
  import type { ListFilter, ListSort } from "./types";
  let {
    columns,
    filters,
    shown,
    expanded,
    sort,
    count,
    total,
    noun,
    onFilters,
    onShown,
    onExpanded,
    onSort,
  }: {
    columns: ListFilter[];
    filters: Record<string, string[]>;
    shown: string[];
    expanded: boolean;
    sort: ListSort | null;
    count: number;
    total: number;
    noun: string;
    onFilters: (value: Record<string, string[]>) => void;
    onShown: (value: string[]) => void;
    onExpanded: (value: boolean) => void;
    onSort: (value: ListSort) => void;
  } = $props();
  const filtered = $derived(
    Object.values(filters).some((values) => values.length),
  );
  function toggleShown(id: string) {
    const wasShown = shown.includes(id);
    onShown(
      shown.includes(id)
        ? shown.filter((value) => value !== id)
        : [...shown, id],
    );
    if (wasShown) onFilters({ ...filters, [id]: [] });
  }
</script>

<header class="maintenance-list-header">
  <span class="maintenance-list-count" role="status"
    >{count === total ? count : `${count} of ${total}`} {noun}</span
  >
  <div class="maintenance-list-controls">
    {#if filtered}<Button
        variant="ghost"
        size="sm"
        onclick={() => onFilters({})}>Clear filters</Button
      >{/if}
    {#each columns.filter( (column) => shown.includes(column.id), ) as column (column.id)}
      <MaintenanceListFilter
        {column}
        selected={filters[column.id] ?? []}
        {sort}
        onSelected={(value) => onFilters({ ...filters, [column.id]: value })}
        {onSort}
      />
    {/each}
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>
        {#snippet child({ props })}<Button
            {...props}
            variant="ghost"
            size="icon-sm"
            aria-label="Choose filter columns"><Columns3 /></Button
          >{/snippet}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end">
        <DropdownMenu.Group>
          <DropdownMenu.Label>Header filters</DropdownMenu.Label>
          {#each columns as column (column.id)}
            <DropdownMenu.CheckboxItem
              checked={shown.includes(column.id)}
              closeOnSelect={false}
              onCheckedChange={() => toggleShown(column.id)}
              >{column.label}</DropdownMenu.CheckboxItem
            >
          {/each}
        </DropdownMenu.Group>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
    <ToggleGroup.Root
      type="single"
      variant="outline"
      size="sm"
      value={expanded ? "expanded" : "compact"}
      aria-label="Row display"
      onValueChange={(value) => {
        if (value) onExpanded(value === "expanded");
      }}
    >
      <ToggleGroup.Item
        value="expanded"
        aria-label="Show expanded rows"
        title="Expanded rows"><Rows2 /></ToggleGroup.Item
      >
      <ToggleGroup.Item
        value="compact"
        aria-label="Show compact rows"
        title="Compact rows"><AlignJustify /></ToggleGroup.Item
      >
    </ToggleGroup.Root>
  </div>
</header>
