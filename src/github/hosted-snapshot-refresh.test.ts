import { afterEach, expect, it, vi } from "vitest";
import { HostedApi } from "./hosted-api";
import { HostedReadPort } from "./hosted-read-port";
import { HostedReviewPort } from "./hosted-resources";
import { MemoryResponseCache } from "../cache/response-cache";
import { ReviewController } from "../maintenance/review/controller.svelte";
import type {
  MaintenanceDetail,
  MaintenanceSnapshot,
} from "../maintenance/types";
import type { ReviewCommandPort } from "../maintenance/review/types";

const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const close of cleanup.splice(0)) close();
});
async function fixture(state: "passed" | "failed" = "failed") {
  const card: MaintenanceDetail = {
    item: {
      id: "pr:lapismd/example:1",
      repository: "lapismd/example",
      kind: "pull-request",
      category: "product",
      title: "A pull request",
      number: 1,
      status: state,
      url: "https://github.com/lapismd/example/pull/1",
      updatedAt: new Date().toISOString(),
      reasons: [],
      actions: [{ kind: "merge-pr", label: "Merge", available: true }],
      target: { kind: "pull-request", sha: "a".repeat(40) },
    },
    description: "Source description",
    checks: [{ id: "1", name: "Build", state }],
  };
  let snapshot: MaintenanceSnapshot = {
    items: [card.item],
    details: [card],
    repositories: [{ repository: card.item.repository, available: true }],
    fetchedAt: new Date().toISOString(),
  };
  const send = vi.fn<typeof fetch>(async () => Response.json(snapshot));
  const api = new HostedApi(send),
    cache = new MemoryResponseCache();
  const reader = new HostedReadPort(api, cache),
    port = new HostedReviewPort(api, reader, cache);
  const execute = vi.fn<ReviewCommandPort["execute"]>(async () => {
    throw Error("No command expected");
  });
  const review = new ReviewController(() => [], port, { execute });
  reader.onSnapshot = (value) =>
    review.reconcile(value.items.map((item) => item.id));
  cleanup.push(() => {
    review.dispose();
    port.dispose();
  });
  const read = () => reader.readSnapshot(new AbortController().signal);
  await read();
  await review.select(card.item.id);
  return {
    card,
    reader,
    review,
    send,
    read,
    update: (value: MaintenanceSnapshot) => {
      snapshot = value;
    },
    snapshot,
    execute,
  };
}
it("updates selected completed checks from a newer background snapshot with no detail requests", async () => {
  const f = await fixture();
  f.update({
    ...f.snapshot,
    details: [
      { ...f.card, checks: [{ id: "1", name: "Build", state: "passed" }] },
    ],
  });
  await f.read();
  expect(f.review.resources.checks.data?.[0]?.state).toBe("passed");
  expect(f.send).toHaveBeenCalledTimes(2);
});
it("preserves a completed merge receipt when its follow-up snapshot retires the routed target", async () => {
  const f = await fixture("passed");
  f.review.workspaceOpen = true;
  f.execute.mockImplementationOnce(async () => {
    f.update({ ...f.snapshot, items: [], details: [] });
    await f.read();
    return { status: "completed", message: "Merged", url: f.card.item.url };
  });
  await f.review.invoke("merge-pr", f.card.item.id, "Merge");
  expect(f.execute).toHaveBeenCalledOnce();
  expect(f.review.receipt?.result.status).toBe("completed");
  expect(f.review.selectedId).toBeNull();
  expect(f.review.workspaceOpen).toBe(false);
  expect(f.review.resources.overview.error).toBeUndefined();
  expect(f.send).toHaveBeenCalledTimes(2);
});
it("closes a retired PR workspace without fetching its removed resources", async () => {
  const f = await fixture();
  f.review.workspaceOpen = true;
  f.update({ ...f.snapshot, items: [], details: [] });
  await f.read();
  expect(f.review.selectedId).toBeNull();
  expect(f.review.workspaceOpen).toBe(false);
  expect(f.review.resources.overview.error).toBeUndefined();
  expect(f.send).toHaveBeenCalledTimes(2);
});
it("treats a finished deep-link response as retirement instead of a refresh failure", async () => {
  const f = await fixture();
  f.reader.reviewPreview = () => undefined;
  f.send.mockResolvedValue(
    Response.json(
      { error: "This item has left the attention queue." },
      { status: 410 },
    ),
  );
  f.review.workspaceOpen = true;
  await f.review.refresh();
  expect(f.review.selectedId).toBeNull();
  expect(f.review.workspaceOpen).toBe(false);
  expect(f.review.resources.overview.error).toBeUndefined();
});
