<script lang="ts">
  import * as DropdownMenu from "@lapismd/design-core/shadcn/dropdown-menu";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { ChevronDown } from "@lucide/svelte";
  import type { ListFilter, ListSort } from "./types";
  let {
    column,
    selected,
    sort,
    onSelected,
    onSort,
  }: {
    column: ListFilter;
    selected: string[];
    sort: ListSort | null;
    onSelected: (value: string[]) => void;
    onSort: (value: ListSort) => void;
  } = $props();
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger>
    {#snippet child({ props })}
      <Button
        {...props}
        variant="ghost"
        size="sm"
        aria-label={`Filter ${column.label}${selected.length ? ` ${selected.length}` : ""}`}
        title={selected.length ? `Selected: ${selected.join(", ")}` : undefined}
      >
        {column.label}{#if selected.length}{" "}<span
            class="maintenance-list-filter-count">{selected.length}</span
          >{/if}
        <ChevronDown data-icon="inline-end" />
      </Button>
    {/snippet}
  </DropdownMenu.Trigger>
  <DropdownMenu.Content
    align="end"
    style="min-width:14rem;max-width:min(24rem,calc(100vw - 2rem));max-height:22rem;overflow:auto"
  >
    <DropdownMenu.Group>
      <DropdownMenu.Label
        >Filter by {column.label.toLowerCase()}</DropdownMenu.Label
      >
      <DropdownMenu.Item closeOnSelect={false} onSelect={() => onSelected([])}
        >Any {column.label.toLowerCase()}</DropdownMenu.Item
      >
      {#each column.values as value (value)}
        <DropdownMenu.CheckboxItem
          checked={selected.includes(value)}
          closeOnSelect={false}
          onCheckedChange={() =>
            onSelected(
              selected.includes(value)
                ? selected.filter((item) => item !== value)
                : [...selected, value],
            )}>{value}</DropdownMenu.CheckboxItem
        >
      {/each}
    </DropdownMenu.Group>
    {#if column.sortable}
      <DropdownMenu.Separator />
      <DropdownMenu.Group>
        <DropdownMenu.Label
          >Sort by {column.label.toLowerCase()}</DropdownMenu.Label
        >
        <DropdownMenu.RadioGroup
          value={sort?.id === column.id ? sort.direction : ""}
          onValueChange={(direction) => {
            if (direction === "asc" || direction === "desc")
              onSort({ id: column.id, direction });
          }}
        >
          <DropdownMenu.RadioItem value="asc" closeOnSelect={false}
            >Ascending</DropdownMenu.RadioItem
          >
          <DropdownMenu.RadioItem value="desc" closeOnSelect={false}
            >Descending</DropdownMenu.RadioItem
          >
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Group>
    {/if}
  </DropdownMenu.Content>
</DropdownMenu.Root>
