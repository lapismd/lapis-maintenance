<script lang="ts">
  import { onMount, untrack } from "svelte";
  import OperationsFooter from "../../src/components/maintenance-operations/OperationsFooter.svelte";
  import OperationsAttention from "../../src/components/maintenance-operations/OperationsAttention.svelte";
  import MaintenanceScreen from "../../src/components/maintenance/MaintenanceScreen.svelte";
  import OperationsPanel from "../../src/components/maintenance-operations/OperationsPanel.svelte";
  import { MaintenanceController } from "../../src/maintenance/controller.svelte";
  import { scopedFixture } from "./scoped-fixture";
  import { operatorFixture, decisionHistoryFixture } from "./fixtures";
  import type {
    CommandResult,
    MaintenanceReadPort,
  } from "../../src/maintenance/types";
  let {
    state = "current",
    part = "page",
    shell = false,
    width,
    dark = false,
    uncertain = false,
    action = "rerun-failed",
    view = "operations",
    decisionHistory = false,
    scoped = false,
    refreshError = "",
    currentState = false,
    collectionCoverage,
  }: {
    part?: "page" | "attention" | "footer";
    shell?: boolean;
    width?: number;
    state?: "current" | "stale" | "unsupported" | "unavailable";
    dark?: boolean;
    uncertain?: boolean;
    action?: "rerun-failed" | "approve-run" | "approve-deployment";
    view?: "inbox" | "operations";
    decisionHistory?: boolean;
    scoped?: boolean;
    refreshError?: string;
    currentState?: boolean;
    collectionCoverage?: "global" | "dependency-chain";
  } = $props();
  const snapshot = untrack(() =>
    scoped
      ? scopedFixture()
      : decisionHistory
        ? decisionHistoryFixture()
        : operatorFixture(),
  );
  snapshot.coordinator!.state = untrack(() => state);
  untrack(() => {
    if (!collectionCoverage) return;
    const report = snapshot.coordinator!.report!;
    report.nodes = report.nodes.slice(0, 2).map((node) => ({
      ...node,
      status: "held",
      updates: [],
      waits: [],
      branchHolds: [],
      holds: ["incomplete public source coverage"],
      acceptance: { state: "qualified", reason: "Current checks passed." },
      ownership: { state: "bot-owned", reason: "No manual branch work." },
      attention: [
        {
          code: "explicit-hold",
          category: "other",
          summary: "incomplete public source coverage",
          detail: "incomplete public source coverage",
          remediation:
            "Review this hold in the source repository, then refresh coordinator evidence.",
        },
      ],
    }));
    const source = report.nodes[0]!;
    report.coverage = [
      {
        opaqueId: "d".repeat(64),
        reason:
          collectionCoverage === "global"
            ? "source unavailable; held"
            : "source metadata unavailable; ownership verified",
        scope: collectionCoverage,
        affectedRepositories: report.nodes.map((n) => n.repository),
        ...(collectionCoverage === "dependency-chain"
          ? { repository: source.repository, sourceSha: source.sourceSha }
          : {}),
      },
    ];
    report.operations = [];
    report.releases = [];
    report.publications = [];
    snapshot.issues = [];
  });
  untrack(() => {
    if (!currentState || !snapshot.coordinator?.report) return;
    if (!collectionCoverage) {
      snapshot.coordinator.report.publications.push({
        name: "@example/foundation",
        version: "1.0.1",
        integrity: "sha512-fixture",
      });
      snapshot.coordinator.report.releases[0]!.version = "1.0.1";
    }
    snapshot.repositories = snapshot.coordinator.report.nodes.map((node) => ({
      repository: node.repository,
      available: true,
      inventory: { pullRequests: true, workflows: true },
      actions: {
        branch: "main",
        sha: node.sourceSha,
        state: "passed" as const,
        workflows: 4,
        reason: "Four current-main workflows passed.",
      },
    }));
    snapshot.items = [];
  });
  if (untrack(() => state === "unsupported" || state === "unavailable")) {
    snapshot.coordinator!.report = undefined;
    snapshot.coordinator!.reason =
      "Coordinator report unavailable. Manual controls remain available.";
  }
  untrack(() => {
    if (action !== "rerun-failed")
      for (const item of snapshot.items) {
        item.status = "approval-wait";
        item.actions = [
          { kind: action, label: "Approve eligible fixture", available: true },
        ];
        if (
          action === "approve-deployment" &&
          item.target.kind === "workflow"
        ) {
          item.target = {
            ...item.target,
            kind: "deployment",
            environmentId: 101,
          };
          item.id = `deployment:${item.repository}:${item.target.runId}:101`;
        }
      }
  });
  const read: MaintenanceReadPort = {
    readSnapshot: async () => snapshot,
    refreshRepository: async () => snapshot,
    readDetails: async (id) => ({
      item: snapshot.items.find((i) => i.id === id)!,
      description: "Fixture only",
      checks: [],
    }),
  };
  untrack(() => {
    if (refreshError)
      snapshot.repositories[0] = {
        repository: "example/consumer",
        available: false,
        reason: refreshError,
      };
  });
  let calls = 0;
  const controller = new MaintenanceController(read, {
    execute: async (): Promise<CommandResult> =>
      ++calls === 2 && uncertain
        ? {
            status: "uncertain",
            message: "Fixture outcome unknown. Inspect before retrying.",
          }
        : { status: "accepted", message: "Fixture rerun accepted." },
  });
  controller.view = untrack(() => view);
  const profile = {
    principal: "fixture",
    revision: 0,
    details: {
      display_name: "Demo maintainer",
      description: "Fixture only",
      avatar: null,
      email: null,
      gravatar: false,
    },
  };
  $effect(() => {
    document.documentElement.classList.toggle("dark", dark);
  });
  onMount(() => {
    document.documentElement.classList.toggle("dark", dark);
    void controller.refresh();
    return () => {
      controller.dispose();
      document.documentElement.classList.remove("dark");
    };
  });
</script>

<div
  class="maintenance-app"
  data-ui-theme="lapis"
  style:width={width ? `${width}px` : undefined}
  style:max-width="100%"
  style:height={part === "page" ? "100dvh" : undefined}
>
  {#if shell}<MaintenanceScreen
      {controller}
      {profile}
      {dark}
      onToggleTheme={() => (dark = !dark)}
      onConnect={() => {}}
    />
  {:else if part === "footer"}<OperationsFooter {controller} />
  {:else if part === "attention"}<OperationsAttention {controller} />
  {:else}<OperationsPanel {controller} />{/if}
</div>
