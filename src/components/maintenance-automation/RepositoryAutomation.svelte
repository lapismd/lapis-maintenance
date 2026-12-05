<script lang="ts">
  import { onMount } from "svelte";
  import { Badge } from "@lapismd/design-core/shadcn/badge";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { ExternalLink, Play } from "@lucide/svelte";
  import AutomationEditor from "./AutomationEditor.svelte";
  import AutomationFeedback from "./AutomationFeedback.svelte";
  import { automationContext } from "./context";
  import { automationReadiness } from "../../maintenance/automation/readiness";
  import "./automation.css";
  let { repository }: { repository: string } = $props();
  const context = automationContext();
  const controller = $derived(context?.controller());
  const snapshot = $derived(controller?.snapshot);
  const readiness = $derived(
    snapshot ? automationReadiness(snapshot, repository) : null,
  );
  onMount(() => {
    if (controller) void controller.load();
  });
</script>

<section
  class="automation-repository"
  aria-label={`Dependency automation for ${repository}`}
>
  <header class="automation-heading">
    <div>
      <h2>Dependency automation</h2>
      <p>Use shared defaults or set a policy for this repository.</p>
    </div>
    {#if context?.navigate}<Button
        size="sm"
        variant="outline"
        onclick={() => context.navigate?.()}>Organization settings</Button
      >{/if}
  </header>
  {#if controller}<AutomationFeedback {controller} />{/if}
  {#if snapshot && !snapshot.repositories.includes(repository)}<p role="alert">
      This repository is not currently available to this session. Refresh
      synchronization before changing its policy.
    </p>
  {:else if snapshot && controller && readiness}
    <div class="automation-repository-state">
      <Badge variant="outline">{readiness.state}</Badge>
      <p>{readiness.detail}</p>
      <p>
        Saved revision {snapshot.revision} · Coordinator applied {snapshot
          .application?.revision ?? "not yet reported"}
      </p>
      {#if readiness.observation}<code
          >Source {readiness.observation.sourceSha.slice(0, 8)} · {readiness
            .observation.profile} preparation</code
        >
        <div class="automation-source-links">
          <a
            href={`https://github.com/${repository}/blob/${readiness.observation.sourceSha}/.github/dependency-automation/canonical-intake.json`}
            target="_blank"
            rel="noopener noreferrer"
            >Review source setup<ExternalLink size={12} aria-hidden="true" /></a
          ><a
            href={`https://github.com/${repository}/actions`}
            target="_blank"
            rel="noopener noreferrer"
            >Current checks<ExternalLink size={12} aria-hidden="true" /></a
          >
        </div>
      {/if}
      {#if context?.reconcile}<Button
          size="sm"
          variant="outline"
          onclick={context.reconcile}
          ><Play size={14} aria-hidden="true" />Run coordinator</Button
        >{/if}
    </div>
    {#key `${repository}:${controller.editEpoch}`}<AutomationEditor
        {controller}
        {snapshot}
        {repository}
      />{/key}
  {:else if !controller}<p>
      Automation settings are unavailable in this host.
    </p>{/if}
</section>
