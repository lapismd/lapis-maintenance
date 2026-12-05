<script lang="ts">
  import { Badge } from "@lapismd/design-core/shadcn/badge";
  import { ExternalLink, FileCode, GitBranch, Package } from "@lucide/svelte";
  import type { AttentionItem } from "../../maintenance/operator-types";
  import OperationsSource from "./OperationsSource.svelte";
  import { automationContext } from "../maintenance-automation/context";
  import { repositoryHref } from "../maintenance/repository-navigation";
  const automation = automationContext();
  let { item, policy }: { item: AttentionItem; policy?: string } = $props();
  const fileUrl = (path: string) =>
    `https://github.com/${item.repository}/blob/${item.sourceSha}/${path.split("/").map(encodeURIComponent).join("/")}`;
</script>

<li>
  <div class="operations-detail-row">
    <strong>{item.summary}</strong><Badge variant="outline"
      >{item.category.replaceAll("-", " ")}</Badge
    >
  </div>
  {#if item.detail !== item.summary}<p>{item.detail}</p>{/if}
  <p class="operations-remediation">
    <strong>Next step:</strong>
    {item.remediation}
  </p>
  <div class="operations-attention-links">
    {#if automation?.controller() && item.repository && ["source-preparation", "policy-exclusion"].includes(item.category)}<a
        href={`${repositoryHref(item.repository)}/settings`}
        onclick={(event) => {
          if (
            automation.navigate &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey &&
            !event.altKey
          ) {
            event.preventDefault();
            automation.navigate(item.repository);
          }
        }}>Configure dependency automation</a
      >{/if}
    {#if item.repository}<OperationsSource
        repository={item.repository}
        sha={item.sourceSha}
      />{/if}
    {#if item.repository && item.sourceSha && item.path}<a
        href={fileUrl(item.path)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open affected file: ${item.path}`}
        ><FileCode size={13} aria-hidden="true" />{item.path}<ExternalLink
          size={12}
          aria-hidden="true"
        /></a
      >{/if}
    {#if item.category === "source-preparation" && item.code !== "changesets-onboarding" && item.repository && item.sourceSha}<a
        href={fileUrl(".github/dependency-automation/canonical-intake.json")}
        target="_blank"
        rel="noopener noreferrer"
        ><FileCode size={13} aria-hidden="true" />Review preparation policy<ExternalLink
          size={12}
          aria-hidden="true"
        /></a
      >{/if}
    {#if item.code === "changesets-onboarding" && item.repository}<a
        href={`https://github.com/${item.repository}/issues?q=is%3Aissue+is%3Aopen+Changesets`}
        target="_blank"
        rel="noopener noreferrer"
        ><FileCode size={13} aria-hidden="true" />Review Changesets onboarding<ExternalLink
          size={12}
          aria-hidden="true"
        /></a
      >{/if}
    {#if policy && ["channel-admission", "publisher-policy"].includes(item.code)}<a
        href={`https://github.com/lapismd/dependency-automation/blob/${policy}/config/${item.code === "channel-admission" ? "channels" : "publications"}.json`}
        target="_blank"
        rel="noopener noreferrer"
        ><FileCode size={13} aria-hidden="true" />Review {item.code ===
        "channel-admission"
          ? "channel"
          : "publisher"} policy<ExternalLink size={12} aria-hidden="true" /></a
      >{/if}
    {#if item.code === "publication-verification" && item.repository}<a
        href={`https://github.com/${item.repository}/actions`}
        target="_blank"
        rel="noopener noreferrer"
        ><ExternalLink size={13} aria-hidden="true" />Inspect publication
        workflows</a
      >{/if}
    {#if item.repository && item.branch}<a
        href={`https://github.com/${item.repository}/tree/${item.branch.split("/").map(encodeURIComponent).join("/")}`}
        target="_blank"
        rel="noopener noreferrer"
        ><GitBranch size={13} aria-hidden="true" />{item.branch}<ExternalLink
          size={12}
          aria-hidden="true"
        /></a
      >{/if}
    {#if item.package}<a
        href={`https://www.npmjs.com/package/${encodeURIComponent(item.package)}`}
        target="_blank"
        rel="noopener noreferrer"
        ><Package size={13} aria-hidden="true" />{item.package}<ExternalLink
          size={12}
          aria-hidden="true"
        /></a
      >{/if}
  </div>
</li>
