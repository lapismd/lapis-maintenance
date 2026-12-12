<script lang="ts">
  import { ScrollArea } from "@lapismd/design-core/shadcn/scroll-area";
  import { onMount } from "svelte";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Badge } from "@lapismd/design-core/shadcn/badge";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import { RefreshCw, Workflow, Play } from "@lucide/svelte";
  import MaintenanceList from "../maintenance-list/MaintenanceList.svelte";
  import MaintenanceListRow from "../maintenance-list/MaintenanceListRow.svelte";
  import AutomationEditor from "./AutomationEditor.svelte";
  import AutomationFeedback from "./AutomationFeedback.svelte";
  import { automationContext } from "./context";
  import { automationReadiness } from "../../maintenance/automation/readiness";
  import { repositoryHref } from "../maintenance/repository-navigation";
  import "./automation.css";
  const context = automationContext();
  const controller = $derived(context?.controller());
  const snapshot = $derived(controller?.snapshot);
  let query = $state("");
  const rows = $derived(
    snapshot
      ? snapshot.repositories
          .filter((r) => r.toLowerCase().includes(query.toLowerCase()))
          .map((r) => automationReadiness(snapshot, r))
      : [],
  );
  onMount(() => {
    if (controller) void controller.load();
  });
</script>

<ScrollArea
  style="height:100%;min-height:0;width:100%"
  viewportProps={{
    role: "region",
    "aria-label": "Automation settings content",
  }}
>
  <section class="automation-page" aria-label="Automation settings">
    <header class="automation-heading">
      <div>
        <h1>Automation settings</h1>
        <p>
          Shared defaults for first-party dependency maintenance. Repository
          settings can override them.
        </p>
      </div>
      <div class="automation-source-links">
        {#if context?.reconcile}<Button
            variant="outline"
            size="sm"
            onclick={context.reconcile}
            ><Play size={14} aria-hidden="true" />Run coordinator</Button
          >{/if}
        {#if controller}<Button
            variant="ghost"
            size="sm"
            disabled={controller.loading || controller.saving}
            onclick={() => {
              void controller.load(true);
            }}
            ><RefreshCw size={14} aria-hidden="true" />Refresh settings</Button
          >{/if}
      </div>
    </header>
    {#if controller}<AutomationFeedback {controller} />{/if}
    {#if snapshot && controller}
      <p>
        Saved revision <strong>{snapshot.revision}</strong> · Coordinator
        applied
        <strong>{snapshot.application?.revision ?? "not yet reported"}</strong
        >{#if snapshot.application}
          · Last checked {new Date(
            snapshot.application.observedAt,
          ).toLocaleString()}{/if}
      </p>
      <div class="automation-layout">
        {#key controller.editEpoch}<AutomationEditor
            {controller}
            {snapshot}
          />{/key}
        <div class="automation-repositories">
          <Input
            aria-label="Search automation repositories"
            placeholder="Search repositories…"
            bind:value={query}
          />
          <MaintenanceList
            items={rows}
            label="Repository automation"
            noun="repositories"
            storageKey="automation:repositories"
            identify={(r) => r.repository}
            columns={[
              {
                id: "repository",
                label: "Repository",
                value: (r) => r.repository,
                sortable: true,
              },
              {
                id: "state",
                label: "Readiness",
                value: (r) => r.state,
                sortable: true,
              },
              {
                id: "policy",
                label: "Policy",
                value: (r) =>
                  snapshot.document.overrides[r.repository]
                    ? "Repository override"
                    : "Organization defaults",
                sortable: true,
              },
            ]}
          >
            {#snippet row(item, expanded)}
              <MaintenanceListRow
                {expanded}
                tone={item.state === "Ready"
                  ? "success"
                  : item.state === "Failed"
                    ? "failure"
                    : "muted"}
              >
                {#snippet leading()}<Workflow size={16} />{/snippet}
                {#snippet title()}<a
                    class="automation-repository-link"
                    href={`${repositoryHref(item.repository)}/settings`}
                    onclick={(event) => {
                      if (
                        context?.navigate &&
                        !event.ctrlKey &&
                        !event.metaKey &&
                        !event.shiftKey &&
                        !event.altKey
                      ) {
                        event.preventDefault();
                        context.navigate(item.repository);
                      }
                    }}>{item.repository}</a
                  ><Badge variant="outline">{item.state}</Badge>{/snippet}
                {#snippet metadata()}<span>{item.detail}</span><span
                    >{snapshot.document.overrides[item.repository]
                      ? "Repository override"
                      : "Organization defaults"}</span
                  >{/snippet}
              </MaintenanceListRow>
            {/snippet}
          </MaintenanceList>
        </div>
      </div>
    {:else if !controller}<p>
        Automation settings are unavailable in this host.
      </p>{/if}
  </section>
</ScrollArea>
