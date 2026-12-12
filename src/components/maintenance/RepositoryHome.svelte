<script lang="ts">
  import * as Tabs from "@lapismd/design-core/shadcn/tabs";
  import { Badge } from "@lapismd/design-core/shadcn/badge";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import {
    Activity,
    ExternalLink,
    GitBranch,
    GitPullRequest,
    Inbox,
    Tag,
    Workflow,
    Settings2,
  } from "@lucide/svelte";
  import PostMergeBanner from "./PostMergeBanner.svelte";
  import ActivityFeed from "../maintenance-activity/ActivityFeed.svelte";
  import RepositoryQueue from "./RepositoryQueue.svelte";
  import RepositoryReleases from "./RepositoryReleases.svelte";
  import RepositoryAutomation from "../maintenance-automation/RepositoryAutomation.svelte";
  import { automationContext } from "../maintenance-automation/context";
  import { repositoryHome } from "../../maintenance/repository-home";
  import {
    repositoryActionLabels,
    repositoryActionState,
  } from "../../maintenance/repository-actions";
  import type { MaintenanceController } from "../../maintenance/controller.svelte";
  import type { ActivityController } from "../../maintenance/activity/controller.svelte";
  import "../maintenance-review/workspace.css";
  let {
    controller,
    activity,
    selectedId = "",
    onOpenInbox,
    onOpenItem,
  }: {
    controller: MaintenanceController;
    activity?: ActivityController;
    selectedId?: string;
    onOpenInbox: (repository: string) => void;
    onOpenItem?: (id: string) => void;
  } = $props();
  const automation = automationContext();
  const home = $derived(
    repositoryHome(
      controller.snapshot,
      controller.reports.evidence ?? controller.snapshot?.coordinator,
      controller.repositoryHome ?? "",
    ),
  );
  const coverage = $derived(home.coverage);
  const branch = $derived(coverage?.actions?.branch ?? "default branch");
</script>

<section class="review-workspace" aria-label="Repository workspace">
  <header class="review-workspace-heading">
    <div class="review-workspace-title">
      <h1>
        {home.owner}<span class="review-pr-number">/{home.name}</span>
      </h1>
      <Button
        variant="outline"
        size="sm"
        onclick={() => onOpenInbox(home.repository)}
        ><Inbox size={14} aria-hidden="true" />Open in Inbox</Button
      >
    </div>
    <div class="review-workspace-meta">
      <GitBranch size={14} aria-hidden="true" /><code>{branch}</code>
      <span
        >{coverage
          ? repositoryActionLabels[repositoryActionState(coverage)]
          : "Unknown"}</span
      >
      <span>{coverage?.available === false ? "Unavailable" : "Available"}</span>
      <a
        class="review-external"
        href={`https://github.com/${home.repository}`}
        target="_blank"
        rel="noopener noreferrer"
        >GitHub<ExternalLink size={12} aria-hidden="true" /></a
      >
    </div>
  </header>
  <Tabs.Root
    value={controller.repositoryTab}
    onValueChange={(value) => {
      if (
        [
          "overview",
          "pull-requests",
          "workflows",
          "releases",
          "settings",
        ].includes(value)
      )
        controller.repositoryTab = value as typeof controller.repositoryTab;
    }}
    class="review-workspace-tabs"
  >
    <Tabs.List class="review-tabs-list" aria-label="Repository sections">
      <Tabs.Trigger value="overview"
        ><Activity size={14} aria-hidden="true" />Overview</Tabs.Trigger
      >
      <Tabs.Trigger value="pull-requests"
        ><GitPullRequest size={14} aria-hidden="true" />Pull requests<Badge
          variant="secondary">{home.pullRequests.length}</Badge
        ></Tabs.Trigger
      >
      <Tabs.Trigger value="workflows"
        ><Workflow size={14} aria-hidden="true" />Workflows<Badge
          variant="secondary">{home.workflows.length}</Badge
        ></Tabs.Trigger
      >
      <Tabs.Trigger value="releases"
        ><Tag size={14} aria-hidden="true" />Releases<Badge variant="secondary"
          >{home.releases.length}</Badge
        ></Tabs.Trigger
      >
      {#if automation?.controller()}<Tabs.Trigger value="settings"
          ><Settings2 size={14} aria-hidden="true" />Settings</Tabs.Trigger
        >{/if}
    </Tabs.List>
    <Tabs.Content value="overview" class="review-tab-content">
      <PostMergeBanner
        failures={home.postMergeFailures}
        coverage={coverage?.postMerge}
        onOpen={onOpenItem}
      />
      <div class="repository-home-activity">
        {#if activity}<ActivityFeed
            controller={activity}
            query={{
              search: "",
              repositories: [home.repository],
              repositoriesRestricted: true,
              statuses: [],
            }}
            {selectedId}
            onOpen={(id) => onOpenItem?.(id)}
            onRepository={() => {}}
          />{:else}<p class="review-muted">
            Activity for this repository is not loaded.
          </p>{/if}
      </div>
    </Tabs.Content>
    <Tabs.Content value="pull-requests" class="review-tab-content"
      ><RepositoryQueue
        repository={home.repository}
        items={home.pullRequests}
        kind="pull-request"
        now={controller.snapshot?.fetchedAt}
        onOpen={onOpenItem}
      /></Tabs.Content
    >
    <Tabs.Content value="workflows" class="review-tab-content"
      ><RepositoryQueue
        repository={home.repository}
        items={home.workflows}
        kind="workflow"
        now={controller.snapshot?.fetchedAt}
        onOpen={onOpenItem}
      /></Tabs.Content
    >
    <Tabs.Content value="releases" class="review-tab-content">
      {#if home.releases.length}<RepositoryReleases
          releases={home.releases}
          repository={home.repository}
        />
      {:else}
        <p class="review-muted">
          No coordinator release is recorded for this repository.
          <a
            href={`https://github.com/${home.repository}/releases`}
            target="_blank"
            rel="noopener noreferrer">View releases on GitHub</a
          >
        </p>
      {/if}
    </Tabs.Content>
    {#if automation?.controller()}<Tabs.Content
        value="settings"
        class="review-tab-content"
        ><RepositoryAutomation repository={home.repository} /></Tabs.Content
      >{/if}
  </Tabs.Root>
</section>

<style>
  .repository-home-activity {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 24rem;
    min-width: 0;
    overflow: hidden;
  }
  .repository-home-activity :global(.activity-feed-content),
  .repository-home-activity :global(.activity-skeleton) {
    padding-inline: 2rem;
  }
  .repository-home-activity
    :global(.activity-entry:has(.activity-entry-select)) {
    margin-inline: -1.75rem;
    margin-block: 0.35rem;
    padding-inline: 1.75rem;
    border-radius: var(--radius);
  }
  .repository-home-activity
    :global(
      .activity-entry.activity-entry-connected:has(.activity-entry-select)
    )::before {
    inset-inline-start: calc(1.75rem + 1.125rem);
    bottom: calc(-0.75rem - 0.7rem);
  }
  .repository-home-activity :global(.activity-entry-select) {
    inset-inline-start: calc(-1 * (2.25rem + 0.75rem + 1.75rem));
    inset-inline-end: -1.75rem;
  }
  .repository-home-activity
    :global(.activity-entry:has(.activity-entry-select):hover),
  .repository-home-activity
    :global(.activity-entry:has(.activity-entry-select):focus-within) {
    background: color-mix(in srgb, var(--foreground) 6%, var(--background));
  }
  .repository-home-activity
    :global(.activity-entry:has(.activity-entry-selected)),
  .repository-home-activity
    :global(.activity-entry:has(.activity-entry-selected):hover) {
    background: color-mix(in srgb, var(--primary) 12%, var(--background));
  }
  .repository-home-activity :global(.activity-entry:hover article),
  .repository-home-activity
    :global(.activity-entry:has(.activity-entry-selected) article) {
    background: transparent;
  }
  .review-muted {
    margin-inline: 2rem;
  }
  @media (max-width: 700px) {
    .review-muted {
      margin-inline: 1rem;
    }
  }
</style>
