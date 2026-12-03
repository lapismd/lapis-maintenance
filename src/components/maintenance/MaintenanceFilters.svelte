<script lang="ts">
  import * as InputGroup from "@lapismd/design-core/shadcn/input-group";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Search, X } from "@lucide/svelte";
  import KindFilter from "./KindFilter.svelte";
  import RepositoryFilter from "./RepositoryFilter.svelte";
  import StatusFilter from "./StatusFilter.svelte";
  import RepositoryActionsFilter from "./RepositoryActionsFilter.svelte";
  import type { MaintenanceController } from "../../maintenance/controller.svelte";
  let { controller }: { controller: MaintenanceController } = $props();
</script>

<div
  class="maintenance-filters"
  aria-label={controller.view === "operations"
    ? "Operations filters"
    : "Inbox filters"}
>
  <div class="maintenance-search">
    <InputGroup.Root
      ><InputGroup.Addon
        ><Search size={16} aria-hidden="true" /></InputGroup.Addon
      ><InputGroup.Input
        aria-label="Search maintenance items"
        placeholder="Search repositories, updates, reasons…"
        value={controller.query}
        oninput={(event) => (controller.query = event.currentTarget.value)}
      /></InputGroup.Root
    >
  </div>
  {#if controller.view === "inbox"}<KindFilter {controller} />{/if}
  <RepositoryFilter {controller} />
  {#if controller.view === "operations"}<RepositoryActionsFilter
      {controller}
    />{:else}<StatusFilter {controller} />{/if}
  {#if controller.query || controller.kinds.length || controller.repositories.length || controller.statuses.length || controller.repositoryStatuses.length}<Button
      size="icon-sm"
      variant="ghost"
      style="border-radius:50%"
      class="maintenance-clear-filters"
      aria-label="Clear filters"
      title="Clear filters"
      onclick={() => controller.resetFilters()}
      ><X size={16} aria-hidden="true" /></Button
    >{/if}
</div>
