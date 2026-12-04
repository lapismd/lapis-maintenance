<script lang="ts">
  import type { Snippet } from "svelte";
  let {
    expanded,
    tone = "muted",
    leading,
    title,
    metadata,
    trailing,
  }: {
    expanded: boolean;
    tone?: "success" | "failure" | "waiting" | "muted";
    leading: Snippet;
    title: Snippet;
    metadata?: Snippet;
    trailing?: Snippet;
  } = $props();
</script>

<div class="maintenance-list-row" data-tone={tone}>
  <span class="maintenance-list-mark" aria-hidden="true"
    >{@render leading()}</span
  >
  <div class="maintenance-list-copy">
    <div class="maintenance-list-title">{@render title()}</div>
    {#if expanded && metadata}<div class="maintenance-list-meta">
        {@render metadata()}
      </div>{/if}
  </div>
  {#if trailing}<div class="maintenance-list-trailing">
      {@render trailing()}
    </div>{/if}
</div>
