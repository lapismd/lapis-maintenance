<script lang="ts" generics="Item">
  import { untrack, type Snippet } from "svelte";
  import * as Empty from "@lapismd/design-core/shadcn/empty";
  import { ListFilter } from "@lucide/svelte";
  import MaintenanceListHeader from "./MaintenanceListHeader.svelte";
  import type { ListColumn } from "./types";
  import { tablePreferences } from "./preferences-context";
  import { initialTableView } from "../../maintenance/table-preferences";
  import "./maintenance-list.css";
  let {
    items,
    label,
    storageKey,
    noun = "items",
    columns,
    identify,
    row,
    emptyMessage = "No items match these filters.",
    defaultExpanded = true,
  }: {
    items: Item[];
    label: string;
    storageKey: string;
    noun?: string;
    columns: ListColumn<Item>[];
    identify: (item: Item) => string;
    row: Snippet<[Item, boolean]>;
    emptyMessage?: string;
    defaultExpanded?: boolean;
  } = $props();
  const preferences = tablePreferences();
  const readView = (key: string) =>
    initialTableView(
      preferences?.read(key),
      columns.map((column) => column.id),
      defaultExpanded,
    );
  let activeKey = $state(untrack(() => storageKey));
  let view = $state(untrack(() => readView(storageKey)));
  $effect.pre(() => {
    if (storageKey !== activeKey) {
      activeKey = storageKey;
      view = untrack(() => readView(storageKey));
    }
  });
  $effect(() => {
    preferences?.write(activeKey, $state.snapshot(view));
  });
  const fields = $derived(
    columns.map((column) => ({
      id: column.id,
      label: column.label,
      sortable: column.sortable,
      values: [
        ...new Set([
          ...items.map(column.value),
          ...(view.filters[column.id] ?? []),
        ]),
      ].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    })),
  );
  const visible = $derived.by(() => {
    const filtered = items.filter((item) =>
      columns.every((column) => {
        const values = view.filters[column.id] ?? [];
        return !values.length || values.includes(column.value(item));
      }),
    );
    const column = columns.find((column) => column.id === view.sort?.id);
    if (!view.sort || !column) return filtered;
    const direction = view.sort.direction === "asc" ? 1 : -1;
    return filtered.toSorted(
      (a, b) =>
        column
          .value(a)
          .localeCompare(column.value(b), undefined, { numeric: true }) *
        direction,
    );
  });
</script>

<section
  class="maintenance-list"
  aria-label={label}
  data-density={view.expanded ? "expanded" : "compact"}
>
  <MaintenanceListHeader
    columns={fields}
    filters={view.filters}
    shown={view.shown}
    expanded={view.expanded}
    sort={view.sort}
    count={visible.length}
    total={items.length}
    {noun}
    onFilters={(value) => (view.filters = value)}
    onShown={(value) => (view.shown = value)}
    onExpanded={(value) => (view.expanded = value)}
    onSort={(value) => (view.sort = value)}
  />
  {#if visible.length}
    <ul aria-label={`${label} rows`} class="maintenance-list-rows">
      {#each visible as item (identify(item))}<li>
          {@render row(item, view.expanded)}
        </li>{/each}
    </ul>
  {:else}
    <Empty.Root>
      <Empty.Header
        ><Empty.Media variant="icon"><ListFilter /></Empty.Media><Empty.Title
          >No matching items</Empty.Title
        ><Empty.Description>{emptyMessage}</Empty.Description></Empty.Header
      >
    </Empty.Root>
  {/if}
</section>
