<script lang="ts">
  import { untrack } from "svelte";
  import { Switch } from "@lapismd/design-core/shadcn/switch";
  import * as RadioGroup from "@lapismd/design-core/shadcn/radio-group";
  import { Label } from "@lapismd/design-core/shadcn/label";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Save } from "@lucide/svelte";
  import AutomationPackagePicker from "./AutomationPackagePicker.svelte";
  import { parseAutomationPolicy } from "../../maintenance/automation/policy";
  import { policyPackageChoices } from "../../maintenance/automation/readiness";
  import type { AutomationController } from "../../maintenance/automation/controller.svelte";
  import type { AutomationSnapshot } from "../../maintenance/automation/types";
  import "./automation.css";
  let {
    controller,
    snapshot,
    repository = null,
  }: {
    controller: AutomationController;
    snapshot: AutomationSnapshot;
    repository?: string | null;
  } = $props();
  const baseline = untrack(() =>
    structuredClone(
      repository
        ? (snapshot.document.overrides[repository] ??
            snapshot.document.defaults)
        : snapshot.document.defaults,
    ),
  );
  const revision = untrack(() => snapshot.revision);
  const wasInherited = untrack(
    () => !!repository && !snapshot.document.overrides[repository],
  );
  let inherited = $state(wasInherited);
  let draft = $state(structuredClone(baseline));
  const id = $props.id();
  const pendingSetup = $derived(!snapshot.application);
  const disabled = $derived(
    inherited || controller.saving || controller.loading || pendingSetup,
  );
  const observation = $derived(
    snapshot.application?.repositories.find((r) => r.repository === repository),
  );
  const choices = $derived(
    policyPackageChoices(snapshot, repository ? observation : undefined),
  );
  const validation = $derived.by(() => {
    if (inherited) return "";
    try {
      parseAutomationPolicy(draft);
      return "";
    } catch (error) {
      return error instanceof Error ? error.message : "Invalid policy.";
    }
  });
  const dirty = $derived(
    inherited !== wasInherited ||
      (!inherited && JSON.stringify(draft) !== JSON.stringify(baseline)),
  );
</script>

<form
  class="automation-editor"
  aria-label={repository
    ? `Automation policy for ${repository}`
    : "Organization automation defaults"}
  onsubmit={(event) => {
    event.preventDefault();
    if (!validation && dirty && !pendingSetup)
      void controller.save(
        repository,
        inherited ? null : parseAutomationPolicy(draft),
        revision,
      );
  }}
>
  <div>
    <h2>{repository ? "Repository policy" : "Organization defaults"}</h2>
    <p>
      Compatible first-party maintenance. Deprecated Deno code stays excluded.
    </p>
  </div>
  {#if pendingSetup}<p role="status">
      Coordinator setup is pending. Settings can be saved after its first
      verified policy application.
    </p>{/if}
  {#if repository}<div class="automation-field">
      <div class="automation-field-copy">
        <Label for={`${id}-inherit`}>Use organization defaults</Label>
        <p>Inherit the shared policy for this repository.</p>
      </div>
      <Switch
        id={`${id}-inherit`}
        bind:checked={inherited}
        disabled={controller.saving || controller.loading || pendingSetup}
      />
    </div>{/if}
  <fieldset {disabled} class="automation-fields">
    <legend class="maintenance-sr-only">Automation policy</legend>
    <div class="automation-field">
      <div class="automation-field-copy">
        <Label for={`${id}-enabled`}>Enable dependency automation</Label>
        <p>
          Prepare supported updates after source, registry and CI checks pass.
        </p>
      </div>
      <Switch id={`${id}-enabled`} bind:checked={draft.enabled} {disabled} />
    </div>
    {#if !draft.enabled}<div class="automation-input">
        <Label for={`${id}-reason`}>Pause reason</Label><Input
          id={`${id}-reason`}
          bind:value={draft.reason}
          maxlength={240}
          {disabled}
          placeholder="Why is automation paused?"
        />
      </div>{/if}
    <fieldset class="automation-scope">
      <legend>Package scope</legend>
      <RadioGroup.Root
        value={draft.packageMode}
        {disabled}
        aria-label="Package scope"
        onValueChange={(value) => {
          if (value === "all" || value === "selected") {
            draft.packageMode = value;
            if (value === "all") draft.packages = [];
          }
        }}
      >
        <div class="automation-radio">
          <RadioGroup.Item id={`${id}-all`} value="all" /><Label
            for={`${id}-all`}>All first-party packages</Label
          >
        </div>
        <div class="automation-radio">
          <RadioGroup.Item id={`${id}-selected`} value="selected" /><Label
            for={`${id}-selected`}>Selected packages only</Label
          >
        </div>
      </RadioGroup.Root>
      {#if draft.packageMode === "selected"}<AutomationPackagePicker
          label="Selected packages"
          {choices}
          selected={draft.packages}
          {disabled}
          onChange={(value) => (draft.packages = value)}
        />{/if}
      <AutomationPackagePicker
        label="Excluded packages"
        {choices}
        selected={draft.excludedPackages}
        {disabled}
        onChange={(value) => (draft.excludedPackages = value)}
      />
    </fieldset>
    <div class="automation-field">
      <div class="automation-field-copy">
        <Label for={`${id}-merge`}
          >Auto-merge qualified compatible updates</Label
        >
        <p>
          Repository protections and fresh candidate checks continue to apply.
        </p>
      </div>
      <Switch id={`${id}-merge`} bind:checked={draft.autoMerge} {disabled} />
    </div>
  </fieldset>
  {#if validation}<p class="automation-validation" role="status">
      {validation}
    </p>{/if}
  <div class="automation-editor-footer">
    <span>Editing revision {revision}</span><Button
      type="submit"
      size="sm"
      disabled={!dirty ||
        !!validation ||
        controller.saving ||
        controller.loading ||
        pendingSetup}
    >
      <Save size={14} aria-hidden="true" />{controller.saving
        ? "Saving…"
        : "Save changes"}
    </Button>
  </div>
</form>
