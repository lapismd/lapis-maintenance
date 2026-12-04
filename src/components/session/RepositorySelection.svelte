<script lang="ts">
  import * as CommandView from "@lapismd/design-core/shadcn/command-view";
  import * as Accordion from "@lapismd/design-core/shadcn/accordion";
  import { SquareCheck, FolderGit2, Plus } from "@lucide/svelte";
  import { validRepository } from "../../github/models";
  import { activeRepository } from "../../maintenance/retired-repositories";
  let {
    title,
    candidates,
    selected,
    onToggle,
    allowNew = false,
  }: {
    title: string;
    candidates: string[];
    selected: string[];
    onToggle: (repository: string) => void;
    allowNew?: boolean;
  } = $props();
  let search = $state("");
  const query = $derived(search.trim());
  const rows = $derived(
    [...new Set(candidates)]
      .toSorted()
      .filter(
        (repo) =>
          activeRepository(repo) &&
          repo.toLowerCase().includes(query.toLowerCase()),
      ),
  );
  const canAdd = $derived(
    allowNew &&
      validRepository(query) &&
      activeRepository(query) &&
      !candidates.includes(query),
  );
</script>

<Accordion.Item value={title}>
  <Accordion.Trigger>{title} · {selected.length}</Accordion.Trigger>
  <Accordion.Content>
    <CommandView.Root
      label={`Search ${title.toLowerCase()}`}
      shouldFilter={false}
      loop
    >
      <CommandView.Input
        bind:value={search}
        aria-label={`Search ${title.toLowerCase()}`}
        placeholder={allowNew
          ? "Search or enter owner/repository…"
          : "Search repositories…"}
      />
      <CommandView.List
        aria-label={title}
        aria-multiselectable="true"
        style="max-height:14rem"
      >
        <CommandView.Empty
          >{allowNew
            ? "Enter an owner/repository name to add it."
            : "No repositories found."}</CommandView.Empty
        >
        <CommandView.Group heading={title}>
          {#each rows as repository (repository)}
            <CommandView.Item
              value={repository}
              onSelect={() => onToggle(repository)}
            >
              {#snippet child({ props })}<div
                  {...props}
                  role="option"
                  aria-label={repository}
                  aria-selected={selected.includes(repository)}
                >
                  <CommandView.ItemIcon
                    data-repository-selected={selected.includes(repository)
                      ? "true"
                      : "false"}
                  >
                    {#if selected.includes(repository)}<SquareCheck
                        aria-hidden="true"
                      />{:else}<FolderGit2 aria-hidden="true" />{/if}
                  </CommandView.ItemIcon>
                  <CommandView.ItemLabel>{repository}</CommandView.ItemLabel>
                </div>{/snippet}
            </CommandView.Item>
          {/each}
          {#if canAdd}<CommandView.Item
              value={`Add ${query}`}
              onSelect={() => {
                onToggle(query);
                search = "";
              }}
              ><CommandView.ItemIcon
                ><Plus aria-hidden="true" /></CommandView.ItemIcon
              ><CommandView.ItemLabel>Add {query}</CommandView.ItemLabel
              ></CommandView.Item
            >{/if}
        </CommandView.Group>
      </CommandView.List>
      <CommandView.Footer
        >Select multiple · Changes apply when saved</CommandView.Footer
      >
    </CommandView.Root>
  </Accordion.Content>
</Accordion.Item>
