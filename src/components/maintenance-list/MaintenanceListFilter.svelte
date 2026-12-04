<script lang="ts">
  import * as Popover from "@lapismd/design-core/shadcn/popover";
  import * as CommandView from "@lapismd/design-core/shadcn/command-view";
  import * as ToggleGroup from "@lapismd/design-core/shadcn/toggle-group";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { ChevronDown, Square, SquareCheck } from "@lucide/svelte";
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
  let search = $state("");
</script>

<Popover.Root
  onOpenChange={(open) => {
    if (!open) search = "";
  }}
>
  <Popover.Trigger>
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
  </Popover.Trigger>
  <Popover.Content
    align="end"
    aria-label={`${column.label} filter`}
    style="width:min(24rem,calc(100vw - 2rem));--ui-popover-padding:0;--ui-popover-gap:0"
  >
    <CommandView.Root label={`Search ${column.label.toLowerCase()}`} loop>
      <CommandView.Input
        bind:value={search}
        aria-label={`Search ${column.label.toLowerCase()}`}
        placeholder={`Search ${column.label.toLowerCase()}…`}
      />
      <CommandView.List
        aria-label={`${column.label} values`}
        aria-multiselectable="true"
        style="max-height:16rem"
      >
        <CommandView.Empty>No matching values.</CommandView.Empty>
        <CommandView.Group heading={`Filter by ${column.label.toLowerCase()}`}>
          {#each column.values as value (value)}
            <CommandView.Item
              {value}
              onSelect={() =>
                onSelected(
                  selected.includes(value)
                    ? selected.filter((item) => item !== value)
                    : [...selected, value],
                )}
            >
              {#snippet child({ props })}
                <div
                  {...props}
                  role="option"
                  aria-selected={selected.includes(value)}
                >
                  <CommandView.ItemIcon>
                    {#if selected.includes(value)}<SquareCheck
                        aria-hidden="true"
                      />{:else}<Square aria-hidden="true" />{/if}
                  </CommandView.ItemIcon>
                  <CommandView.ItemLabel>{value}</CommandView.ItemLabel>
                </div>
              {/snippet}
            </CommandView.Item>
          {/each}
        </CommandView.Group>
      </CommandView.List>
    </CommandView.Root>
    <CommandView.Footer>
      <Button
        variant="ghost"
        size="sm"
        onclick={() => {
          onSelected([]);
          search = "";
        }}>Any {column.label.toLowerCase()}</Button
      >
      {#if column.sortable}
        <ToggleGroup.Root
          type="single"
          variant="outline"
          size="sm"
          aria-label={`Sort by ${column.label.toLowerCase()}`}
          value={sort?.id === column.id ? sort.direction : ""}
          onValueChange={(direction) => {
            if (direction === "asc" || direction === "desc")
              onSort({ id: column.id, direction });
          }}
        >
          <ToggleGroup.Item value="asc">Ascending</ToggleGroup.Item>
          <ToggleGroup.Item value="desc">Descending</ToggleGroup.Item>
        </ToggleGroup.Root>
      {/if}
    </CommandView.Footer>
  </Popover.Content>
</Popover.Root>
