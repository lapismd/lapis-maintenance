<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import type { AutomationController } from "../../maintenance/automation/controller.svelte";
  let { controller }: { controller: AutomationController } = $props();
</script>

{#if controller.error || controller.saveError}<div
    class="automation-feedback"
    data-error="true"
    role="alert"
  >
    <p>{controller.saveError || controller.error}</p>
    <Button
      variant="outline"
      size="sm"
      disabled={controller.loading || controller.saving}
      onclick={() => {
        void controller.load(true);
      }}>Reload current policy</Button
    >
  </div>{/if}
{#if controller.notice}<div class="automation-feedback" role="status">
    <p>{controller.notice}</p>
  </div>{/if}
{#if controller.loading}<p role="status">Loading automation settings…</p>{/if}
