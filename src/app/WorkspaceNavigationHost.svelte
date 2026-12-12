<script lang="ts">
  import type { MaintenanceController } from "../maintenance/controller.svelte";
  import type { ReviewController } from "../maintenance/review/controller.svelte";
  import { bindWorkspaceNavigation } from "../session/workspace-navigation";
  let {
    inbox,
    review,
    bound,
  }: {
    inbox: MaintenanceController;
    review: ReviewController;
    bound: () => void;
  } = $props();
  $effect(() => {
    bound();
    return bindWorkspaceNavigation(inbox, review);
  });
</script>
