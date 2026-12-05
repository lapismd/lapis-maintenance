<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Play } from "@lucide/svelte";
  import type { MaintenanceController } from "../../maintenance/controller.svelte";
  import type { DispatchController } from "../../maintenance/dispatch/controller.svelte";
  let {
    inbox,
    dispatch,
  }: { inbox: MaintenanceController; dispatch: DispatchController } = $props();
</script>

<Button
  variant="ghost"
  size="icon-sm"
  aria-label="Run workflow"
  title="Run workflow"
  onclick={() => {
    const repository =
      inbox.repositories.length === 1
        ? inbox.repositories[0]
        : inbox.snapshot?.repositories.find((r) => r.available)?.repository;
    if (repository) void dispatch.show(repository);
  }}><Play aria-hidden="true" /></Button
>
