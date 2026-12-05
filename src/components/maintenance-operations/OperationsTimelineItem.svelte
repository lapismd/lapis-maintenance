<script lang="ts">
  import "./operations-content.css";
  import type { Snippet } from "svelte";
  import { useOperationsDisclosure } from "./disclosure.svelte";
  import * as Collapsible from "@lapismd/design-core/shadcn/collapsible";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import {
    TagList,
    type TagListItem,
  } from "@lapismd/design-core/shadcn/tag-list";
  import {
    CircleDot,
    CircleCheck,
    CircleAlert,
    Clock3,
    ChevronRight,
    ChevronDown,
  } from "@lucide/svelte";
  import { operationTone } from "../../maintenance/operations";
  import "./operations-timeline.css";
  let {
    title,
    summary,
    status,
    secondaryStatus,
    icon: Icon = CircleDot,
    attentionCategory,
    detailsInset = true,
    children,
  }: {
    title: string;
    summary: string;
    status: string;
    secondaryStatus?: string;
    icon?: typeof CircleDot;
    attentionCategory?: string;
    detailsInset?: boolean;
    children: Snippet;
  } = $props();
  const statusLabel = (value: string) =>
    value.startsWith("sdk-only-")
      ? `SDK-only ${value.slice(9).replaceAll("-", " ")}`
      : value.replaceAll("-", " ");
  function statusTag(value: string, id: string): TagListItem {
    const tone = operationTone(value);
    return {
      id,
      label: statusLabel(value),
      icon:
        tone === "success"
          ? CircleCheck
          : tone === "failure" || tone === "attention"
            ? CircleAlert
            : Clock3,
      tone:
        tone === "failure"
          ? "danger"
          : tone === "attention"
            ? "warning"
            : tone === "success"
              ? "success"
              : /wait|running|admitted|refresh/.test(value)
                ? "accent"
                : "neutral",
    };
  }
  const tags = $derived([
    statusTag(status, `status:${status}`),
    ...(secondaryStatus
      ? [statusTag(secondaryStatus, `secondary:${secondaryStatus}`)]
      : []),
    ...(attentionCategory
      ? [
          {
            id: `category:${attentionCategory}`,
            label: attentionCategory.replaceAll("-", " "),
            variant: "outline" as const,
          },
        ]
      : []),
  ]);
  const accessibleLabel = $derived(
    [
      title,
      summary,
      attentionCategory?.replaceAll("-", " "),
      statusLabel(status),
      secondaryStatus ? statusLabel(secondaryStatus) : undefined,
    ]
      .filter(Boolean)
      .join(" "),
  );
  const disclosure = useOperationsDisclosure(() => false);
</script>

<li class="operations-timeline-row" data-tone={operationTone(status)}>
  <Collapsible.Root bind:open={disclosure.open}>
    <div class="operations-row-heading">
      <Collapsible.Trigger
        >{#snippet child({ props })}<Button
            {...props}
            variant="ghost"
            class="operations-row-toggle"
            aria-label={accessibleLabel}
          >
            <span class="operations-row-main">
              <span class="operations-row-icon"
                ><Icon size={16} aria-hidden="true" /></span
              >
              <span class="operations-row-copy"
                ><strong>{title}</strong>{" "}<span>{summary}</span></span
              >
            </span>
            <span class="operations-row-chevron"
              >{#if disclosure.open}<ChevronDown
                  size={14}
                  aria-hidden="true"
                />{:else}<ChevronRight
                  size={14}
                  aria-hidden="true"
                />{/if}</span
            >
          </Button>{/snippet}</Collapsible.Trigger
      >
      <TagList
        {tags}
        label={`${title} status tags`}
        class="operations-row-tags"
      />
    </div>
    <Collapsible.Content
      ><div class="operations-row-details" data-inset={detailsInset}>
        {@render children()}
      </div></Collapsible.Content
    >
  </Collapsible.Root>
</li>
