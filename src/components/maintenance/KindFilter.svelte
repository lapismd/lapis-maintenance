<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as Popover from "@lapismd/design-core/shadcn/popover";
  import * as CommandView from "@lapismd/design-core/shadcn/command-view";
  import {
    Check,
    ChevronDown,
    GitPullRequest,
    ShieldCheck,
    Workflow,
  } from "@lucide/svelte";
  import type { MaintenanceController } from "../../maintenance/controller.svelte";
  import { itemKindLabels, type ItemKind } from "../../maintenance/types";
  let { controller }: { controller: MaintenanceController } = $props();
  const icons = {
    "pull-request": GitPullRequest,
    workflow: Workflow,
    approval: ShieldCheck,
  };
  const label = $derived(
    controller.kinds.length === 0
      ? "All items"
      : controller.kinds.length === 1
        ? itemKindLabels[controller.kinds[0]!]
        : `${controller.kinds.length} item kinds`,
  );
  function toggle(kind: ItemKind) {
    controller.kinds = controller.kinds.includes(kind)
      ? controller.kinds.filter((value) => value !== kind)
      : [...controller.kinds, kind];
  }
</script>

<Popover.Root>
  <Popover.Trigger>
    {#snippet child({ props })}
      <Button
        {...props}
        variant="outline"
        aria-label={`Filter item kinds: ${label}`}
      >
        {label}<ChevronDown size={14} aria-hidden="true" />
      </Button>
    {/snippet}
  </Popover.Trigger>
  <Popover.Content
    align="start"
    sideOffset={8}
    collisionPadding={12}
    style="width:min(22rem,calc(100vw - 2rem));padding:0.5rem"
    aria-label="Choose item kinds"
  >
    <CommandView.Root label="Search item kinds" loop>
      <CommandView.Input
        aria-label="Search item kinds"
        placeholder="Search pull requests, workflows, approvals…"
      />
      <CommandView.List aria-label="Item kinds" aria-multiselectable="true">
        <CommandView.Empty>No item kinds found.</CommandView.Empty>
        <CommandView.Group heading="Item kinds">
          <CommandView.Item
            value="All items"
            onSelect={() => (controller.kinds = [])}
          >
            {#snippet child({ props })}
              <div
                {...props}
                role="option"
                aria-selected={!controller.kinds.length}
              >
                <CommandView.ItemLabel>All items</CommandView.ItemLabel>
                {#if !controller.kinds.length}<Check
                    size={16}
                    aria-hidden="true"
                  />{/if}
              </div>
            {/snippet}
          </CommandView.Item>
          {#each Object.entries(itemKindLabels) as [kind, kindLabel] (kind)}
            {@const Icon = icons[kind as ItemKind]}
            <CommandView.Item
              value={kindLabel}
              onSelect={() => toggle(kind as ItemKind)}
            >
              {#snippet child({ props })}
                <div
                  {...props}
                  role="option"
                  aria-selected={controller.kinds.includes(kind as ItemKind)}
                >
                  <CommandView.ItemIcon
                    ><Icon size={16} aria-hidden="true" /></CommandView.ItemIcon
                  >
                  <CommandView.ItemLabel>{kindLabel}</CommandView.ItemLabel>
                  {#if controller.kinds.includes(kind as ItemKind)}<Check
                      size={16}
                      aria-hidden="true"
                    />{/if}
                </div>
              {/snippet}
            </CommandView.Item>
          {/each}
        </CommandView.Group>
      </CommandView.List>
      <CommandView.Footer>Select multiple · Escape to close</CommandView.Footer>
    </CommandView.Root>
  </Popover.Content>
</Popover.Root>
