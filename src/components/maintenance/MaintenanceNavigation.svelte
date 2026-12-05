<script lang="ts">
  import {
    AppShell,
    type AppShellController,
  } from "@lapismd/design-core/shell";
  import * as Tooltip from "@lapismd/design-core/shadcn/tooltip";
  import MaintenanceNavigationItem from "./MaintenanceNavigationItem.svelte";
  import MaintenanceRepositories from "./MaintenanceRepositories.svelte";
  import { Inbox, Activity, Workflow, Settings2 } from "@lucide/svelte";
  import { automationContext } from "../maintenance-automation/context";
  import type { MaintenanceController } from "../../maintenance/controller.svelte";
  import lapisLogo from "../../assets/maintenance-logo.png";
  import MaintenanceProfile from "./MaintenanceProfile.svelte";
  import type { PersonalProfile } from "@lapismd/repository-ui/settings";
  import { appBuild } from "../../build-info";
  import type { View } from "../../maintenance/types";
  let {
    controller,
    shell,
    dark,
    onToggleTheme,
    onConnect,
    profile,
    sessionMode = "demo",
    onDisconnect,
    onNavigate,
    onRepository,
  }: {
    controller: MaintenanceController;
    shell: AppShellController;
    dark: boolean;
    onToggleTheme: () => void;
    onConnect: () => void;
    profile: PersonalProfile;
    sessionMode?: "demo" | "github";
    onDisconnect?: () => void;
    onNavigate?: (view: View) => void;
    onRepository?: (repository?: string) => void;
  } = $props();
  const compact = $derived(
    shell.mobile.resolvedMode === "desktop" &&
      shell.left.collapsed &&
      !shell.left.previewed,
  );
  const automation = automationContext();
  const navigation = $derived([
    { id: "operations" as View, label: "Operations", icon: Workflow },
    { id: "inbox" as View, label: "Inbox", icon: Inbox },
    { id: "activity" as View, label: "Activity", icon: Activity },
    ...(automation?.controller()
      ? [
          {
            id: "automation" as View,
            label: "Automation settings",
            icon: Settings2,
          },
        ]
      : []),
  ]);
</script>

<AppShell.Sidebar
  side="left"
  label="Maintenance navigation"
  mobileLabel="Navigation"
  variant="rail"
  constraintPriority={0}
>
  <AppShell.Sidebar.Header>
    <div class="maintenance-brand-header">
      <div class="maintenance-brand" data-compact={compact}>
        <img src={lapisLogo} alt="Lapis logo" width="26" height="26" />
        {#if !compact}
          <span class="maintenance-brand-text"
            >Lapis<span class="maintenance-brand-sub">Maintenance</span></span
          >
          {#if appBuild}<a
              class="maintenance-build-version"
              href={appBuild.url}
              target="_blank"
              rel="noopener noreferrer"
              title={appBuild.sha}
              aria-label={`App version ${appBuild.label} — view commit on GitHub`}
              >{appBuild.label}</a
            >
          {:else}<span
              class="maintenance-build-version"
              title="Development build">dev</span
            >{/if}
        {/if}
      </div>
    </div>
  </AppShell.Sidebar.Header>
  <AppShell.Sidebar.Body
    ><Tooltip.Provider
      ><nav
        class="maintenance-navigation"
        data-compact={compact}
        aria-label="Maintenance views"
      >
        {#if !compact}<h2 class="maintenance-nav-section">Workspace</h2>{/if}
        {#each navigation as entry}<MaintenanceNavigationItem
            {entry}
            {controller}
            {shell}
            {compact}
            {onNavigate}
          />{/each}
      </nav>
      <MaintenanceRepositories
        {controller}
        {compact}
        {onRepository}
      /></Tooltip.Provider
    >
  </AppShell.Sidebar.Body>
  <AppShell.Sidebar.Footer style="padding-inline:0"
    ><MaintenanceProfile
      {controller}
      {profile}
      {compact}
      {dark}
      {onToggleTheme}
      {onConnect}
      {sessionMode}
      {onDisconnect}
    /></AppShell.Sidebar.Footer
  >
</AppShell.Sidebar>
