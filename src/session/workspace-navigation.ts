import {
  repositoryActionLabels,
  type RepositoryActionState,
} from "../maintenance/repository-actions";
import { untrack } from "svelte";
import type { MaintenanceController } from "../maintenance/controller.svelte";
import type { ReviewController } from "../maintenance/review/controller.svelte";
import {
  itemKindLabels,
  type ItemKind,
  type View,
  type RepositoryTab,
} from "../maintenance/types";
import type { ReviewTab } from "../maintenance/review/types";
const views: View[] = ["operations", "inbox", "activity", "automation"];
const repositoryTabs: RepositoryTab[] = [
  "overview",
  "pull-requests",
  "workflows",
  "releases",
  "settings",
];
const tabs: ReviewTab[] = ["overview", "checks", "activity"];
const isKind = (value: string): value is ItemKind =>
  Object.hasOwn(itemKindLabels, value);
export function applyBoardHash(board: string, inbox: MaintenanceController) {
  const [rawView = "inbox", query] = board.split("?"),
    params = new URLSearchParams(query),
    requested = (params.get("kinds") ?? "").split(",").filter(isKind);
  inbox.view = isKind(rawView)
    ? "inbox"
    : views.includes(rawView as View)
      ? (rawView as View)
      : "inbox";
  inbox.kinds = isKind(rawView) && !requested.length ? [rawView] : requested;
  inbox.repositories = (params.get("repositories") ?? "")
    .split(",")
    .filter(Boolean);
  inbox.statuses = (params.get("statuses") ?? "")
    .split(",")
    .filter((value) =>
      [
        "approval-wait",
        "failed",
        "review-needed",
        "blocked",
        "draft",
        "running",
        "cancelled",
        "unavailable",
        "passed",
      ].includes(value),
    ) as typeof inbox.statuses;
  inbox.query = params.get("q") ?? "";
  inbox.repositoryStatuses = [
    ...new Set(
      (params.get("branchStates") ?? "")
        .split(",")
        .filter((state) => Object.hasOwn(repositoryActionLabels, state)),
    ),
  ] as RepositoryActionState[];
}
export function workspaceHash(
  inbox: MaintenanceController,
  review: ReviewController,
): string {
  const params = new URLSearchParams();
  if (inbox.repositories.length)
    params.set("repositories", inbox.repositories.join(","));
  if (inbox.statuses.length) params.set("statuses", inbox.statuses.join(","));
  if (inbox.kinds.length) params.set("kinds", inbox.kinds.join(","));
  if (inbox.query) params.set("q", inbox.query);
  if (inbox.repositoryStatuses.length)
    params.set("branchStates", inbox.repositoryStatuses.join(","));
  const board = `${inbox.view}${params.size ? `?${params}` : ""}`;
  if (inbox.repositoryHome && !review.workspaceOpen) {
    const [owner, name] = inbox.repositoryHome.split("/");
    return `#repo/${encodeURIComponent(owner ?? inbox.repositoryHome)}/${encodeURIComponent(name ?? "")}${inbox.repositoryTab !== "overview" ? `/${inbox.repositoryTab}` : ""}`;
  }
  const identity = /^pr:([^:]+):(\d+)$/.exec(review.selectedId ?? "");
  if (review.workspaceOpen && identity)
    return `#pr/${encodeURIComponent(identity[1]!)}/${identity[2]}/${review.tab}?back=${encodeURIComponent(board)}`;
  return `#${board}`;
}
export function bindWorkspaceNavigation(
  inbox: MaintenanceController,
  review: ReviewController,
) {
  const changed = () => {
    const value = location.hash.slice(1),
      pr = /^pr\/([^/]+)\/(\d+)\/(overview|checks|activity)/.exec(value);
    const home = !pr && /^repo\/([^/?]+)\/([^/?]+)(?:\/([^/?]+))?/.exec(value);
    if (home) {
      inbox.repositoryHome = `${decodeURIComponent(home[1]!)}/${decodeURIComponent(home[2]!)}`;
      inbox.repositoryTab = repositoryTabs.includes(home[3] as RepositoryTab)
        ? (home[3] as RepositoryTab)
        : "overview";
      inbox.view = "inbox";
      review.close();
      return;
    }
    inbox.repositoryHome = null;
    const board = pr
      ? (new URLSearchParams(value.split("?")[1]).get("back") ?? "inbox")
      : value;
    applyBoardHash(board, inbox);
    if (pr) {
      const id = `pr:${decodeURIComponent(pr[1]!)}:${pr[2]}`;
      void review.select(id);
      review.workspaceOpen = true;
      if (tabs.includes(pr[3] as ReviewTab)) review.setTab(pr[3] as ReviewTab);
    } else review.close();
  };
  untrack(changed);
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
}
export function writeWorkspaceHash(
  inbox: MaintenanceController,
  review: ReviewController,
) {
  const hash = workspaceHash(inbox, review);
  if (location.hash !== hash) location.hash = hash;
}
