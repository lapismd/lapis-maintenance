<script lang="ts">
  import * as Popover from "@lapismd/design-core/shadcn/popover";
  import * as CommandView from "@lapismd/design-core/shadcn/command-view";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { ChevronDown, Square, SquareCheck, Plus } from "@lucide/svelte";
  let {
    label,
    choices,
    selected,
    disabled = false,
    onChange,
  }: {
    label: string;
    choices: string[];
    selected: string[];
    disabled?: boolean;
    onChange: (selected: string[]) => void;
  } = $props();
  let search = $state("");
  const candidates = $derived([...new Set([...choices, ...selected])].sort());
  const query = $derived(search.trim());
  const canAdd = $derived(
    /^@(?:lapismd|lapis-notes)\/[a-z0-9][a-z0-9._-]*$/.test(query) &&
      query.length <= 150 &&
      !candidates.includes(query),
  );
  const toggle = (name: string) =>
    onChange(
      selected.includes(name)
        ? selected.filter((v) => v !== name)
        : [...selected, name].sort(),
    );
</script>

<Popover.Root
  onOpenChange={(open) => {
    if (!open) search = "";
  }}
>
  <Popover.Trigger>
    {#snippet child({ props })}<Button
        {...props}
        {disabled}
        variant="outline"
        size="sm"
        aria-label={`${label} (${selected.length})`}
      >
        {label} ({selected.length})<ChevronDown size={14} aria-hidden="true" />
      </Button>{/snippet}
  </Popover.Trigger>
  <Popover.Content
    align="start"
    style="width:min(30rem,calc(100vw - 2rem));--ui-popover-padding:0;--ui-popover-gap:0"
    aria-label={label}
  >
    <CommandView.Root label={`Search ${label.toLowerCase()}`} loop>
      <CommandView.Input
        bind:value={search}
        aria-label={`Search ${label.toLowerCase()}`}
        placeholder="Search or enter a first-party package…"
      />
      <CommandView.List
        aria-label={label}
        aria-multiselectable="true"
        style="max-height:16rem"
      >
        <CommandView.Empty>No matching packages.</CommandView.Empty>
        <CommandView.Group heading={label}>
          {#each candidates as name (name)}<CommandView.Item
              value={name}
              onSelect={() => toggle(name)}
            >
              {#snippet child({ props })}<div
                  {...props}
                  role="option"
                  aria-selected={selected.includes(name)}
                >
                  <CommandView.ItemIcon
                    >{#if selected.includes(name)}<SquareCheck
                        aria-hidden="true"
                      />{:else}<Square
                        aria-hidden="true"
                      />{/if}</CommandView.ItemIcon
                  >
                  <CommandView.ItemLabel>{name}</CommandView.ItemLabel>
                </div>{/snippet}
            </CommandView.Item>{/each}
          {#if canAdd}<CommandView.Item
              value={`Add ${query}`}
              onSelect={() => {
                toggle(query);
                search = "";
              }}
            >
              <CommandView.ItemIcon
                ><Plus aria-hidden="true" /></CommandView.ItemIcon
              ><CommandView.ItemLabel>Add {query}</CommandView.ItemLabel>
            </CommandView.Item>{/if}
        </CommandView.Group>
      </CommandView.List>
      <CommandView.Footer
        ><Button size="sm" variant="ghost" onclick={() => onChange([])}
          >Clear selection</Button
        ></CommandView.Footer
      >
    </CommandView.Root>
  </Popover.Content>
</Popover.Root>
