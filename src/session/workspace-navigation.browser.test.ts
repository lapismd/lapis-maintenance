import { expect, it, vi } from "vitest";
import {
  bindWorkspaceNavigation,
  writeWorkspaceHash,
} from "./workspace-navigation";
import { ReviewController } from "../maintenance/review/controller.svelte";
import { MaintenanceController } from "../maintenance/controller.svelte";
import { MemoryMaintenancePort } from "../../catalog/memory-port";
import { MemoryReviewPort } from "../../catalog/review/memory-port";
import { flushSync, mount, unmount } from "svelte";
import WorkspaceNavigationHost from "../app/WorkspaceNavigationHost.svelte";
it("binds a routed workspace once while selected resources update", async () => {
  const id = "pr:lapismd/plugin-registry:63";
  history.replaceState(null, "", "#pr/lapismd%2Fplugin-registry/63/overview");
  const port = new MemoryMaintenancePort("populated", 0);
  const inbox = new MaintenanceController(port, port);
  const reviews = new MemoryReviewPort("ready", 0);
  const data = reviews.data.get("registry")!;
  data.overview.id = id;
  reviews.summaries[0]!.id = id;
  reviews.data.set(id, data);
  const review = new ReviewController(reviews.summaries, reviews, reviews);
  const bound = vi.fn(),
    target = document.createElement("div");
  document.body.appendChild(target);
  const app = mount(WorkspaceNavigationHost, {
    target,
    props: { inbox, review, bound },
  });
  try {
    flushSync();
    await vi.waitFor(() => expect(review.resources.checks.data).toBeDefined());
    flushSync();
    expect(bound).toHaveBeenCalledOnce();
    review.resources = {
      ...review.resources,
      checks: { data: [], loading: false },
    };
    flushSync();
    expect(bound).toHaveBeenCalledOnce();
    expect(review.workspaceOpen).toBe(true);
    expect(reviews.commands).toHaveLength(0);
  } finally {
    await unmount(app);
    target.remove();
    inbox.dispose();
    review.dispose();
    history.replaceState(null, "", "#inbox");
  }
});
it("restores repository settings and the shared automation page without provider commands", () => {
  history.replaceState(null, "", "#repo/lapismd/lapis-notes/settings");
  const port = new MemoryMaintenancePort("populated", 0);
  const inbox = new MaintenanceController(port, port);
  const reviews = new MemoryReviewPort("ready", 0);
  const review = new ReviewController(reviews.summaries, reviews, reviews);
  const unbind = bindWorkspaceNavigation(inbox, review);
  try {
    expect(inbox.repositoryHome).toBe("lapismd/lapis-notes");
    expect(inbox.repositoryTab).toBe("settings");
    writeWorkspaceHash(inbox, review);
    expect(location.hash).toBe("#repo/lapismd/lapis-notes/settings");
    inbox.repositoryHome = null;
    inbox.view = "automation";
    writeWorkspaceHash(inbox, review);
    expect(location.hash).toBe("#automation");
    expect(port.commands).toHaveLength(0);
  } finally {
    unbind();
    inbox.dispose();
    review.dispose();
    history.replaceState(null, "", "#inbox");
  }
});
it("routes a PR/tab and restores board filters through browser Back", async () => {
  history.replaceState(null, "", "#inbox");
  const port = new MemoryMaintenancePort("populated", 0),
    inbox = new MaintenanceController(port, port),
    reviews = new MemoryReviewPort("ready", 0);
  const review = new ReviewController(reviews.summaries, reviews, reviews),
    unbind = bindWorkspaceNavigation(inbox, review);
  try {
    inbox.repositories = ["lapismd/plugin-registry"];
    inbox.statuses = ["review-needed"];
    inbox.kinds = ["pull-request", "approval"];
    inbox.repositoryStatuses = ["failed", "pending"];
    inbox.query = "publish";
    writeWorkspaceHash(inbox, review);
    await vi.waitFor(() => expect(location.hash).toContain("repositories="));
    // Routing identities use provider PR IDs; this fixture keeps its local item identity.
    reviews.summaries[0]!.id = "pr:lapismd/plugin-registry:63";
    const data = reviews.data.get("registry")!;
    data.overview.id = reviews.summaries[0]!.id;
    reviews.data.set(data.overview.id, data);
    await review.select(data.overview.id);
    review.workspaceOpen = true;
    review.setTab("checks");
    writeWorkspaceHash(inbox, review);
    await vi.waitFor(() =>
      expect(location.hash).toContain(
        "#pr/lapismd%2Fplugin-registry/63/checks",
      ),
    );
    await new Promise<void>((resolve) => {
      window.addEventListener("hashchange", () => resolve(), { once: true });
      history.back();
    });
    await vi.waitFor(() => expect(review.workspaceOpen).toBe(false));
    expect(inbox.repositories).toEqual(["lapismd/plugin-registry"]);
    expect(inbox.query).toBe("publish");
    expect(inbox.statuses).toEqual(["review-needed"]);
    expect(inbox.kinds).toEqual(["pull-request", "approval"]);
    expect(inbox.repositoryStatuses).toEqual(["failed", "pending"]);
  } finally {
    unbind();
    inbox.dispose();
    review.dispose();
    history.replaceState(null, "", "#inbox");
  }
});
it("restores retired pull-request, workflow and approval hashes as inbox kind filters", () => {
  history.replaceState(
    null,
    "",
    "#workflow?repositories=lapismd/plugin-registry",
  );
  const port = new MemoryMaintenancePort("populated", 0),
    inbox = new MaintenanceController(port, port),
    reviews = new MemoryReviewPort("ready", 0);
  const review = new ReviewController(reviews.summaries, reviews, reviews),
    unbind = bindWorkspaceNavigation(inbox, review);
  try {
    expect(inbox.view).toBe("inbox");
    expect(inbox.kinds).toEqual(["workflow"]);
    expect(inbox.repositories).toEqual(["lapismd/plugin-registry"]);
    writeWorkspaceHash(inbox, review);
    expect(location.hash.startsWith("#inbox")).toBe(true);
    expect(location.hash).toContain("kinds=workflow");
  } finally {
    unbind();
    inbox.dispose();
    review.dispose();
    history.replaceState(null, "", "#inbox");
  }
});
