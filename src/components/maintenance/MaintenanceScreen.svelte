<script lang="ts">
  import { viewLabels } from "../../maintenance/view-labels";
  import { AppShell, AppShellController } from "@lapismd/design-core/shell";
  import { onDestroy, untrack, type Snippet } from "svelte";
  import MaintenanceNavigation from "./MaintenanceNavigation.svelte";
  import MaintenanceToolbar from "./MaintenanceToolbar.svelte";
  import MaintenanceInbox from "./MaintenanceInbox.svelte";
  import RepositoryHome from "./RepositoryHome.svelte";
  import MaintenanceInspector from "./MaintenanceInspector.svelte";
  import MaintenanceStatus from "./MaintenanceStatus.svelte";
  import ActionInputDialog from "./ActionInputDialog.svelte";
  import type { MaintenanceController } from "../../maintenance/controller.svelte";
  import type { PersonalProfile } from "@lapismd/repository-ui/settings";
  import { provideFeedback } from "../feedback/context";
  import FeedbackHost from "../feedback/FeedbackHost.svelte";
  import { provideRepositoryNavigation } from "./repository-navigation";
  import { automationContext } from "../maintenance-automation/context";
  const automation = automationContext();
  const feedback = provideFeedback();
  let {
    controller,
    profile,
    dark = false,
    onToggleTheme,
    onConnect,
    sessionMode = "demo",
    onDisconnect,
    cacheLabel = "",
    notice = "",
    settings,
  }: {
    controller: MaintenanceController;
    profile: PersonalProfile;
    dark?: boolean;
    onToggleTheme: () => void;
    onConnect: () => void;
    sessionMode?: "demo" | "github";
    onDisconnect?: () => void;
    cacheLabel?: string;
    notice?: string;
    settings?: Snippet;
  } = $props();
  provideRepositoryNavigation((repository) =>
    controller.openRepository(repository),
  );
  const shell = new AppShellController({
    leftWidth: 224,
    rightWidth: 440,
    rightClosed: true,
  });
  const title = $derived(
    controller.repositoryHome?.split("/")[1] ?? viewLabels[controller.view],
  );
  $effect(() => {
    const selected = controller.selectedId;
    untrack(() => {
      if (selected) {
        shell.right.expand();
        if (shell.mobile.resolvedMode === "mobile") shell.mobile.show("right");
      } else {
        shell.right.close();
        shell.mobile.showMain();
      }
    });
  });
  function closeDetail() {
    controller.closeDetail();
    shell.mobile.showMain();
  }
  function openDetail(id: string) {
    shell.right.expand();
    if (shell.mobile.resolvedMode === "mobile") shell.mobile.show("right");
    void controller.select(id);
  }
  onDestroy(() => {
    void shell.dispose();
  });
</script>

<div class="maintenance-app" data-ui-theme="lapis">
  <AppShell.Root
    controller={shell}
    mobileBreakpoint={800}
    desktopMinMainWidth={280}
  >
    <MaintenanceNavigation
      {controller}
      {shell}
      {dark}
      {onToggleTheme}
      {onConnect}
      {profile}
      {sessionMode}
      {onDisconnect}
    />
    <AppShell.Main>
      <MaintenanceToolbar
        {controller}
        {title}
        {sessionMode}
        {cacheLabel}
        {settings}
        summary={!controller.repositoryHome && controller.view !== "automation"}
        onRefresh={controller.view === "automation"
          ? () => automation?.controller()?.load(true)
          : undefined}
        refreshing={controller.view === "automation"
          ? automation?.controller()?.loading
          : undefined}
      />
      <AppShell.Body layout="regions" class="maintenance-shell-body"
        ><div class="maintenance-shell-body-content">
          {#if controller.repositoryHome}{#key controller.repositoryHome}<RepositoryHome
                {controller}
                onOpenInbox={(repository) =>
                  controller.showRepositoryInInbox(repository)}
                onOpenItem={(id) => {
                  const repository = controller.repositoryHome;
                  if (repository) controller.showRepositoryInInbox(repository);
                  openDetail(id);
                }}
              />{/key}{:else}<MaintenanceInbox
              {sessionMode}
              {controller}
              {onConnect}
              onOpen={openDetail}
            />{/if}
        </div>
        <footer class="maintenance-body-status">
          <MaintenanceStatus {controller} {notice} {sessionMode} />
        </footer></AppShell.Body
      >
    </AppShell.Main>
    <MaintenanceInspector {controller} {sessionMode} onClose={closeDetail} />
  </AppShell.Root>
  <ActionInputDialog {controller} {sessionMode} />
  {#if feedback.owned}<FeedbackHost center={feedback.center} />{/if}
</div>
