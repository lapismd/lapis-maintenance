<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Badge } from "@lapismd/design-core/shadcn/badge";
  import { ExternalLink, Play } from "@lucide/svelte";
  import type { WaveNode } from "../../maintenance/operator-types";
  import type { MaintenanceController } from "../../maintenance/controller.svelte";
  import type { DispatchController } from "../../maintenance/dispatch/controller.svelte";
  import { recoveryPreset } from "../../maintenance/operation-recovery";
  import OperationsSource from "./OperationsSource.svelte";
  let {
    node,
    controller,
    dispatch,
  }: {
    node: WaveNode;
    controller: MaintenanceController;
    dispatch?: DispatchController;
  } = $props();
  const evidence = $derived(
    controller.reports.evidence ?? controller.snapshot?.coordinator,
  );
  const recovery = $derived(node.recovery);
  const operation = $derived(
    evidence?.report?.operations.find(
      (o) => o.id === recovery?.operationId && o.repository === node.repository,
    ),
  );
  const preset = $derived(recoveryPreset(evidence, node));
  const failure = $derived(
    recovery?.failureKind
      ? {
          "app-access":
            "The originating writer failed to create a GitHub App token for this repository. Verify its installation selection and permissions before retrying. Successful inventory reads do not prove writer access.",
          "app-credentials":
            "The originating writer lacked its required App configuration. Repair the coordinator's credential availability before retrying; no secret needs to be entered here.",
          "coordinator-audit":
            "The originating writer failed the coordinator advisory audit. Review and resolve those findings before retrying.",
          "source-revalidation":
            "The originating writer stopped at source and ownership revalidation. Compare the original and current source before retrying.",
          "dependency-update":
            "The originating writer failed while updating dependencies. Inspect its run for the package-manager or lockfile error and repair that cause before retrying.",
        }[recovery.failureKind]
      : "",
  );
</script>

{#if recovery && operation}
  <section
    class="operations-detail-section"
    aria-label="Dependency operation recovery"
  >
    <h4>
      Recover dependency operation <Badge variant="outline"
        >{preset ? "Guarded recovery available" : "Review required"}</Badge
      >
    </h4>
    <p>
      The coordinator admitted an update but has no recorded pull request
      outcome for that attempt. It pauses another write until the original
      attempt is accounted for, preserving any existing branch work.
    </p>
    <dl class="operations-properties">
      <dt>Original attempt</dt>
      <dd>
        {#if recovery.runId}<a
            class="operations-inline-link"
            href={`https://github.com/lapismd/dependency-automation/actions/runs/${recovery.runId}`}
            target="_blank"
            rel="noopener noreferrer"
            ><ExternalLink size={13} aria-hidden="true" />Inspect originating
            run{#if recovery.runConclusion}
              · {recovery.runConclusion.replaceAll("_", " ")}{/if}</a
          >{:else}Originating run unavailable{/if}
      </dd>
      <dt>Original source</dt>
      <dd>
        <OperationsSource
          repository={node.repository}
          sha={recovery.sourceSha}
        />
      </dd>
      <dt>Blocked operation</dt>
      <dd><code>{recovery.operationId}</code></dd>
    </dl>
    <p><strong>Recovery assessment:</strong> {recovery.reason}</p>
    {#if failure}<p><strong>Originating failure:</strong> {failure}</p>{/if}
    {#if operation.targets.length}<details>
        <summary>{operation.targets.length} original dependency targets</summary
        >
        <ul>
          {#each operation.targets as target}<li>
              <strong>{target.name}@{target.target}</strong> ·
              <code>{target.path}</code>
              · {target.type}
            </li>{/each}
        </ul>
      </details>{/if}
    {#if dispatch}
      {#if ["app-access", "app-credentials"].includes(recovery.failureKind ?? "")}<Button
          variant="outline"
          size="sm"
          onclick={() =>
            dispatch?.show("lapismd/dependency-automation", {
              path: ".github/workflows/app-readiness.yml",
              ref: "refs/heads/main",
              values: { repository: node.repository.split("/")[1]! },
            })}
          ><Play data-icon="inline-start" aria-hidden="true" />Verify App access</Button
        >{/if}
      {#if preset}<Button
          variant="outline"
          size="sm"
          onclick={() =>
            dispatch?.show("lapismd/dependency-automation", preset!)}
          ><Play
            data-icon="inline-start"
            aria-hidden="true"
          />{recovery.mode === "retry-empty"
            ? "Review guarded retry"
            : "Review partial reconciliation"}</Button
        >{/if}
      <Button
        variant="outline"
        size="sm"
        onclick={() =>
          dispatch?.show("lapismd/dependency-automation", {
            path: ".github/workflows/reconcile.yml",
            ref: "refs/heads/main",
            values: {},
          })}
        ><Play data-icon="inline-start" aria-hidden="true" />Recheck with
        coordinator</Button
      >
    {/if}
    <p class="operations-muted">
      {#if evidence?.state !== "current"}Recovery evidence is stale or
        unavailable. Refresh it before preparing a retry.
      {/if}Recovery rechecks the exact ledger revision, source, checks and
      branch ownership. It does not remove preparation, publication or
      compatibility holds.
    </p>
  </section>
{/if}
