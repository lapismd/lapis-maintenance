<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { MaintenanceController } from "../../src/maintenance/controller.svelte";
  import { DispatchController } from "../../src/maintenance/dispatch/controller.svelte";
  import OperationsPanel from "../../src/components/maintenance-operations/OperationsPanel.svelte";
  import DispatchDialog from "../../src/components/maintenance-dispatch/DispatchDialog.svelte";
  import {
    recoveryFixture,
    recoveryWorkflow,
    recoveryRef,
  } from "./recovery-fixture";
  let {
    mode = "blocked",
    stale = false,
    appFailure = false,
  }: {
    mode?: "blocked" | "retry-empty" | "reconcile-partial";
    stale?: boolean;
    appFailure?: boolean;
  } = $props();
  const snapshot = untrack(() => recoveryFixture(mode, stale, appFailure));
  const controller = new MaintenanceController(
    {
      readSnapshot: async () => snapshot,
      refreshRepository: async () => snapshot,
      readDetails: async () => {
        throw Error("No live item in fixture");
      },
    },
    { execute: async () => ({ status: "rejected", message: "Fixture only" }) },
  );
  controller.view = "operations";
  let submissions = $state(0);
  const dispatch = new DispatchController({
    discover: async () => ({
      workflows: [
        recoveryWorkflow,
        {
          ...recoveryWorkflow,
          id: 13,
          name: "Verify maintenance App readiness",
          path: ".github/workflows/app-readiness.yml",
          inputs: [
            {
              name: "repository",
              description: "Repository to verify",
              type: "choice",
              options: ["consumer"],
              required: true,
            },
          ],
        },
      ],
      refs: [recoveryRef],
      warnings: [],
    }),
    target: async (_repository, workflow) => ({
      workflow,
      ref: recoveryRef,
      inputs: workflow.inputs,
      definitionSha: "a".repeat(40),
      defaultDefinitionSha: "a".repeat(40),
      environments: [],
    }),
    execute: async () => {
      submissions++;
      return {
        status: "accepted",
        message: "Fixture recovery submitted; execution is not confirmed.",
      };
    },
  });
  onMount(() => {
    void controller.refresh();
    return () => {
      controller.dispose();
      dispatch.dispose();
    };
  });
</script>

<div
  class="maintenance-app"
  data-ui-theme="lapis"
  style="height:100dvh;display:flex;flex-direction:column"
>
  <OperationsPanel {controller} {dispatch} />
  <output aria-label="Simulated recovery submissions">{submissions}</output>
  <DispatchDialog controller={dispatch} live={false} />
</div>
