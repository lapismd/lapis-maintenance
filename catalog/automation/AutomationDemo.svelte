<script lang="ts">
  import { onMount, untrack } from "svelte";
  import MaintenanceScreen from "../../src/components/maintenance/MaintenanceScreen.svelte";
  import { provideAutomation } from "../../src/components/maintenance-automation/context";
  import { AutomationController } from "../../src/maintenance/automation/controller.svelte";
  import { MaintenanceController } from "../../src/maintenance/controller.svelte";
  import { automationFixture, type AutomationScenario } from "./fixtures";
  import type { MaintenanceSnapshot } from "../../src/maintenance/types";
  let {
    repository = "",
    mode = "current",
    width,
  }: {
    repository?: string;
    mode?: AutomationScenario;
    width?: number;
  } = $props();
  const fixture = untrack(() => automationFixture(mode));
  const automation = new AutomationController(fixture.port);
  const snapshot: MaintenanceSnapshot = {
    fetchedAt: new Date().toISOString(),
    items: [],
    repositories: fixture
      .initial()
      .repositories.map((repository) => ({ repository, available: true })),
  };
  const inbox = new MaintenanceController(
    {
      readSnapshot: async () => snapshot,
      refreshRepository: async () => snapshot,
      readDetails: async () => {
        throw Error("No fixture item is selected.");
      },
    },
    {
      execute: async () => {
        throw Error("Fixture settings do not execute GitHub commands.");
      },
    },
  );
  inbox.view = "automation";
  untrack(() => {
    if (repository) inbox.openRepositorySettings(repository);
  });
  provideAutomation(
    () => automation,
    (repository) => {
      if (repository) inbox.openRepositorySettings(repository);
      else {
        inbox.repositoryHome = null;
        inbox.view = "automation";
      }
    },
  );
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
  onMount(() => {
    void inbox.refresh();
    return () => {
      automation.dispose();
      inbox.dispose();
    };
  });
</script>

<div
  class="automation-story"
  style:width={width ? `${width}px` : "100%"}
  style:max-width="100%"
  style:height="100dvh"
>
  <MaintenanceScreen
    controller={inbox}
    {profile}
    onToggleTheme={() => {}}
    onConnect={() => {}}
  />
</div>
