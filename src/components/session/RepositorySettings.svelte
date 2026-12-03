<script lang="ts">
  import FeedbackFeed from "../feedback/FeedbackFeed.svelte";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as Accordion from "@lapismd/design-core/shadcn/accordion";
  import RepositorySelection from "./RepositorySelection.svelte";
  import * as Dialog from "@lapismd/design-core/shadcn/dialog";
  import { Settings2 } from "@lucide/svelte";
  import type { MaintenanceSession } from "../../session/session.svelte";
  import { validRepository } from "../../github/models";
  import { activeRepository } from "../../maintenance/retired-repositories";
  let {
    session,
  }: {
    session: Pick<MaintenanceSession, "selection" | "configure"> &
      Partial<Pick<MaintenanceSession, "repositoryDefaults">> & {
        discoveryLabel?: string;
      };
  } = $props();
  let open = $state(false),
    additions = $state(""),
    exclusions = $state(""),
    error = $state(""),
    saveError = $state("");
  const split = (text: string) => [
    ...new Set(
      text
        .split(/[\n,]/)
        .map((value) => value.trim())
        .filter((value) => value && activeRepository(value)),
    ),
  ];
</script>

<FeedbackFeed
  scope="repository-settings"
  notices={saveError
    ? [
        {
          id: "repository-settings:save",
          title: "Could not save repositories",
          message: saveError,
          severity: "error",
        },
      ]
    : []}
/>

<Dialog.Root
  bind:open
  onOpenChange={(value) => {
    if (value) {
      additions = session.selection.additions.join("\n");
      exclusions = session.selection.exclusions.join("\n");
      error = "";
      saveError = "";
    }
  }}
>
  <Dialog.Trigger
    >{#snippet child({ props })}<Button
        {...props}
        variant="ghost"
        size="icon-sm"
        aria-label="Repository settings"
        title="Repository settings"
        ><Settings2 size={15} aria-hidden="true" /></Button
      >{/snippet}</Dialog.Trigger
  >
  <Dialog.Content
    style="width:calc(100vw - 2rem);max-width:48rem;max-height:calc(100dvh - 2rem);overflow-y:auto"
  >
    <Dialog.Header
      ><Dialog.Title>Repository settings</Dialog.Title><Dialog.Description
        >{session.discoveryLabel ??
          "Defaults follow dependency-automation’s current allowlist."} Select repositories
        below or enter additional owner/repository names.</Dialog.Description
      ></Dialog.Header
    >
    <Accordion.Root type="multiple" value={["Default repositories"]}>
      <RepositorySelection
        title="Default repositories"
        candidates={(session.repositoryDefaults ?? []).map(
          (repo) => repo.repository,
        )}
        selected={(session.repositoryDefaults ?? [])
          .map((repo) => repo.repository)
          .filter((repo) => !split(exclusions).includes(repo))}
        onToggle={(repo) => {
          const next = new Set(split(exclusions));
          if (next.has(repo)) next.delete(repo);
          else next.add(repo);
          exclusions = [...next].join("\n");
        }}
      />
      <RepositorySelection
        title="Additional repositories"
        candidates={split(additions)}
        selected={split(additions)}
        allowNew
        onToggle={(repo) => {
          const next = new Set(split(additions));
          if (next.has(repo)) next.delete(repo);
          else next.add(repo);
          additions = [...next].join("\n");
        }}
      />
      <RepositorySelection
        title="Excluded repositories"
        candidates={[
          ...(session.repositoryDefaults ?? []).map((repo) => repo.repository),
          ...split(additions),
          ...split(exclusions),
        ]}
        selected={split(exclusions)}
        allowNew
        onToggle={(repo) => {
          const next = new Set(split(exclusions));
          if (next.has(repo)) next.delete(repo);
          else next.add(repo);
          exclusions = [...next].join("\n");
        }}
      />
    </Accordion.Root>
    {#if error}<p role="alert">{error}</p>{/if}
    <Dialog.Footer
      ><Button variant="ghost" onclick={() => (open = false)}>Cancel</Button
      ><Button
        onclick={async () => {
          const selection = {
            additions: split(additions),
            exclusions: split(exclusions),
          };
          if (
            [...selection.additions, ...selection.exclusions].some(
              (value) => !validRepository(value),
            )
          ) {
            error = "Use owner/repository names without URLs.";
            return;
          }
          try {
            saveError = "";
            await session.configure(selection);
            open = false;
          } catch {
            saveError = "Repository settings could not be saved. Retry.";
          }
        }}>Save repositories</Button
      ></Dialog.Footer
    >
  </Dialog.Content>
</Dialog.Root>
