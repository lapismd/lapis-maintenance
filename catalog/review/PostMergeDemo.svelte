<script lang="ts">
  import { onMount, untrack } from "svelte";
  import ReviewShell from "../../src/components/maintenance-review/ReviewShell.svelte";
  import { MaintenanceController } from "../../src/maintenance/controller.svelte";
  import { ReviewController } from "../../src/maintenance/review/controller.svelte";
  import { ActivityController } from "../../src/maintenance/activity/controller.svelte";
  import { MemoryMaintenancePort } from "../memory-port";
  import { MemoryReviewPort } from "./memory-port";
  import { MemoryActivityPort } from "../activity/memory-port";
  let {
    repository = true,
    theme = "light",
    width,
  }: {
    repository?: boolean;
    theme?: "light" | "dark";
    width?: number;
  } = $props();
  const port = new MemoryMaintenancePort("populated", 0);
  const failed = port.snapshot.items.find((item) => item.id === "failure")!;
  failed.postMerge = {
    branch: "main",
    workflow: "CI",
    workflowId: 1,
    event: "push",
  };
  const inbox = new MaintenanceController(port, port);
  const reviews = new MemoryReviewPort("ready", 0);
  const review = new ReviewController(reviews.summaries, reviews, reviews);
  const activity = new ActivityController(new MemoryActivityPort("populated"));
  let dark = $state(untrack(() => theme === "dark"));
  $effect(() => {
    document.documentElement.classList.toggle("dark", dark);
  });
  onMount(() => {
    void inbox.refresh().then(() => {
      if (repository) inbox.openRepository(failed.repository, true);
    });
    return () => {
      inbox.dispose();
      review.dispose();
      activity.dispose();
      document.documentElement.classList.remove("dark");
    };
  });
  const profile = {
    principal: "demo-maintainer",
    revision: 0,
    details: {
      display_name: "Demo maintainer",
      description: "UI preview",
      avatar: null,
      email: null,
      gravatar: false,
    },
  };
</script>

<div style:width={width ? `${width}px` : "100%"} style:max-width="100%">
  <ReviewShell
    {inbox}
    {review}
    {activity}
    {profile}
    {dark}
    onToggleTheme={() => (dark = !dark)}
  />
</div>
