<script lang="ts">
  import { onMount, untrack } from "svelte";
  import MaintenanceScreen from "../../src/components/maintenance/MaintenanceScreen.svelte";
  import RepositoryQueue from "../../src/components/maintenance/RepositoryQueue.svelte";
  import { MaintenanceController } from "../../src/maintenance/controller.svelte";
  import { listFixture } from "./fixtures";
  import { provideTablePreferences } from "../../src/components/maintenance-list/preferences-context";
  import type {
    TablePreferencePort,
    TableView,
  } from "../../src/maintenance/table-preferences";
  let {
    surface = "operations",
    dark = false,
    width,
    empty = false,
    preferences,
    packageCount = 0,
  }: {
    surface?: "operations" | "repository" | "standalone";
    dark?: boolean;
    width?: number;
    empty?: boolean;
    preferences?: TablePreferencePort;
    packageCount?: number;
  } = $props();
  const saved = new Map<string, TableView>();
  provideTablePreferences(
    untrack(() => preferences) ?? {
      read: (key) => saved.get(key),
      write: (key, view) => saved.set(key, view),
    },
  );
  const snapshot = untrack(() => listFixture(empty, packageCount));
  const controller = new MaintenanceController(
    {
      readSnapshot: async () => snapshot,
      refreshRepository: async () => snapshot,
      readDetails: async (id) => ({
        item: snapshot.items.find((item) => item.id === id)!,
        description: "Fixture only",
        checks: [],
      }),
    },
    {
      execute: async () => ({
        status: "rejected",
        message: "Read-only table review fixture.",
      }),
    },
  );
  controller.view = "operations";
  if (untrack(() => surface === "repository"))
    controller.openRepository("example/design");
  const profile = {
    principal: "fixture",
    revision: 0,
    details: {
      display_name: "Demo maintainer",
      description: "Fixture only",
      avatar: null,
      email: null,
      gravatar: false,
    },
  };
  $effect(() => {
    document.documentElement.classList.toggle("dark", dark);
  });
  onMount(() => {
    void controller.refresh();
    return () => {
      controller.dispose();
      document.documentElement.classList.remove("dark");
    };
  });
</script>

<div
  class="maintenance-app"
  data-ui-theme="lapis"
  style:width={width ? `${width}px` : "100%"}
  style:max-width="100%"
  style:height={surface === "standalone" ? undefined : "100dvh"}
>
  {#if surface === "standalone"}
    <div class="maintenance-list-review">
      <RepositoryQueue
        repository="example/design"
        items={snapshot.items.filter((item) => item.kind === "pull-request")}
        kind="pull-request"
        now={snapshot.fetchedAt}
      />
    </div>
  {:else}
    <MaintenanceScreen
      {controller}
      {profile}
      {dark}
      onToggleTheme={() => (dark = !dark)}
      onConnect={() => {}}
    />
  {/if}
</div>

<style>
  .maintenance-list-review {
    max-width: 64rem;
    margin: 2rem auto;
  }
</style>
